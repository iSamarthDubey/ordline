"""FastAPI routes for multi-org Google/Microsoft OIDC SSO."""

import hmac
import json
import secrets
import time
from collections import deque
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings, get_settings
from src.core.db import get_db
from src.modules.auth.dependencies import (
    ADMIN_ROLES,
    ALL_ROLES,
    AuthContext,
    require_roles,
    require_user,
    resolve_session_context,
)
from src.modules.auth.models import (
    AuthSession,
    Membership,
    Organization,
    OrgInvitation,
    User,
)
from src.modules.auth.oidc import (
    PROVIDER_LABELS,
    authorization_url,
    discover,
    exchange_authorization_code,
    is_configured,
    new_pkce_pair,
    provider_config,
    sign_state,
    verify_id_token,
    verify_state,
)
from src.modules.auth.schemas import (
    CreateOrgRequest,
    DevLoginRequest,
    InvitationDTO,
    InviteMemberRequest,
    MemberDTO,
    MembershipDTO,
    MeResponse,
    ProviderInfo,
    ProvidersResponse,
    SessionStateResponse,
    SwitchOrgRequest,
    UpdateMemberRoleRequest,
    UserDTO,
)
from src.modules.auth.service import (
    ACCESS_COOKIE,
    REFRESH_COOKIE,
    STATE_COOKIE,
    clear_session_cookies,
    create_session,
    hash_token,
    new_token,
    record_audit,
    resolve_dev_user,
    resolve_oidc_user,
    rotate_session,
    set_session_cookies,
)

router = APIRouter(prefix="/auth", tags=["SSO Auth"])
_RATE_BUCKETS: dict[str, deque[float]] = {}


def enforce_rate_limit(
    request: Request, scope: str, limit: int = 20, window: float = 300.0
) -> None:
    """In-process sliding-window limiter for auth initiation endpoints."""
    client = request.client.host if request.client else "unknown"
    key = f"{scope}:{client}"
    now = time.time()
    bucket = _RATE_BUCKETS.setdefault(key, deque())
    while bucket and bucket[0] <= now - window:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(status_code=429, detail="Too many authentication attempts.")
    bucket.append(now)


def _redirect_uri(provider: str, settings: Settings) -> str:
    return f"{settings.API_BASE_URL.rstrip('/')}/api/v1/auth/callback/{provider}"


def _require_auth_secret(settings: Settings) -> None:
    if len(settings.AUTH_SECRET.strip()) < 16:
        raise HTTPException(status_code=503, detail="AUTH_SECRET is not configured.")


async def _me_payload(db: AsyncSession, ctx: AuthContext) -> MeResponse:
    rows = (
        await db.execute(
            select(Membership, Organization)
            .join(Organization, Organization.id == Membership.org_id)
            .where(Membership.user_id == ctx.user.id)
            .order_by(Organization.name)
        )
    ).all()
    memberships = [
        MembershipDTO(
            org_id=org.id,
            org_name=org.name,
            org_slug=org.slug,
            role=membership.role,
        )
        for membership, org in rows
    ]
    return MeResponse(
        user=UserDTO(
            id=ctx.user.id,
            email=ctx.user.email,
            name=ctx.user.name,
            is_active=ctx.user.is_active,
            last_login_at=ctx.user.last_login_at,
        ),
        active_org_id=ctx.session.active_org_id,
        memberships=memberships,
    )


@router.get("/providers", response_model=ProvidersResponse)
async def list_providers(
    settings: Annotated[Settings, Depends(get_settings)],
) -> ProvidersResponse:
    return ProvidersResponse(
        providers=[
            ProviderInfo(
                id=provider_id,
                label=label,
                configured=is_configured(provider_config(provider_id, settings)),
            )
            for provider_id, label in PROVIDER_LABELS.items()
        ],
        dev_login_enabled=(
            settings.ENVIRONMENT.lower() == "development" and settings.AUTH_DEV_LOGIN_ENABLED
        ),
    )


@router.get("/session-state", response_model=SessionStateResponse)
async def session_state(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> SessionStateResponse:
    """Public check used by auth pages to avoid 401 noise for signed-out visitors."""
    ctx = await resolve_session_context(request, db)
    return SessionStateResponse(authenticated=ctx is not None)


@router.post("/dev-login", response_model=MeResponse)
async def dev_login(
    body: DevLoginRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Response:
    """Development-only local sign-in for E2E without external OIDC credentials."""
    if settings.ENVIRONMENT.lower() != "development" or not settings.AUTH_DEV_LOGIN_ENABLED:
        raise HTTPException(status_code=404, detail="Not found.")
    enforce_rate_limit(request, "dev-login")
    try:
        user, memberships = await resolve_dev_user(db, body.email, body.name)
    except ValueError as err:
        raise HTTPException(status_code=403, detail=str(err)) from err
    org_id = memberships[0].org_id
    access, refresh = await create_session(db, user.id, org_id, settings)
    await record_audit(
        db, org_id=org_id, user_id=user.id, action="auth.dev_login", payload={"email": user.email}
    )
    ctx = AuthContext(
        user=user,
        session=(
            await db.scalar(
                select(AuthSession).where(AuthSession.access_token_hash == hash_token(access))
            )
        ),
        org_id=org_id,
        role=memberships[0].role,
    )
    response = Response(
        content=(await _me_payload(db, ctx)).model_dump_json(),
        media_type="application/json",
    )
    set_session_cookies(response, access, refresh, settings)
    return response


@router.get("/login/{provider}")
async def begin_login(
    provider: str,
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
    login_hint: str | None = None,
) -> RedirectResponse:
    enforce_rate_limit(request, f"oidc-{provider}")
    _require_auth_secret(settings)
    config = provider_config(provider, settings)
    if not is_configured(config):
        raise HTTPException(
            status_code=503, detail=f"{PROVIDER_LABELS[provider]} SSO is not configured."
        )
    hint = (login_hint or "").strip()
    if hint and (len(hint) > 254 or "@" not in hint or any(ch.isspace() for ch in hint)):
        raise HTTPException(status_code=422, detail="Invalid login hint email.")
    discovery = await discover(config)
    state = secrets.token_urlsafe(24)
    nonce = secrets.token_urlsafe(24)
    verifier, challenge = new_pkce_pair()
    target = authorization_url(
        config,
        discovery,
        redirect_uri=_redirect_uri(provider, settings),
        state=state,
        nonce=nonce,
        code_challenge=challenge,
        login_hint=hint or None,
    )
    response = RedirectResponse(target, status_code=302)
    # Apple's form_post callback is a cross-site POST, so its state cookie needs
    # SameSite=None; browsers only accept SameSite=None when Secure is also set.
    state_samesite = "none" if provider == "apple" else "lax"
    state_secure = settings.AUTH_COOKIE_SECURE or provider == "apple"
    response.set_cookie(
        STATE_COOKIE,
        sign_state(
            {
                "provider": provider,
                "state": state,
                "nonce": nonce,
                "code_verifier": verifier,
                "expires_at": datetime.now(UTC).timestamp() + 600,
            },
            settings.AUTH_SECRET.strip(),
        ),
        httponly=True,
        secure=state_secure,
        samesite=state_samesite,
        path="/",
        max_age=600,
    )
    return response


@router.get("/callback/{provider}")
async def complete_login(
    provider: str,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    return await _finish_login(provider, request, db, settings, code, state, error)


@router.post("/callback/{provider}")
async def complete_form_post_login(
    provider: str,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> RedirectResponse:
    """Apple returns authorization_code responses as a cross-site form_post."""
    form = await request.form()
    display_name: str | None = None
    raw_user = form.get("user")
    if isinstance(raw_user, str) and raw_user.strip():
        try:
            user_payload = json.loads(raw_user)
            name_payload = user_payload.get("name", {}) if isinstance(user_payload, dict) else {}
            if isinstance(name_payload, dict):
                parts = [str(name_payload.get(k) or "").strip() for k in ("firstName", "lastName")]
                candidate = " ".join(p for p in parts if p).strip()
                display_name = candidate or None
        except (ValueError, TypeError):
            display_name = None
    return await _finish_login(
        provider,
        request,
        db,
        settings,
        str(form.get("code") or "") or None,
        str(form.get("state") or "") or None,
        str(form.get("error") or "") or None,
        display_name=display_name,
    )


async def _finish_login(
    provider: str,
    request: Request,
    db: AsyncSession,
    settings: Settings,
    code: str | None,
    state: str | None,
    error: str | None,
    *,
    display_name: str | None = None,
) -> RedirectResponse:
    _require_auth_secret(settings)
    if error or not code or not state:
        raise HTTPException(
            status_code=401, detail=f"SSO authorization failed: {error or 'missing code'}"
        )

    raw_state = request.cookies.get(STATE_COOKIE)
    if not raw_state:
        raise HTTPException(status_code=401, detail="Missing login state cookie.")
    payload = verify_state(raw_state, settings.AUTH_SECRET.strip())
    if (
        payload.get("provider") != provider
        or not isinstance(payload.get("state"), str)
        or not hmac.compare_digest(state, payload["state"])
    ):
        raise HTTPException(status_code=401, detail="Login state mismatch.")

    config = provider_config(provider, settings)
    discovery = await discover(config)
    tokens = await exchange_authorization_code(
        config,
        discovery,
        code=code,
        redirect_uri=_redirect_uri(provider, settings),
        code_verifier=str(payload.get("code_verifier", "")),
    )
    claims = await verify_id_token(
        config, discovery, str(tokens["id_token"]), nonce=str(payload.get("nonce", ""))
    )
    try:
        user, memberships = await resolve_oidc_user(db, provider, claims, display_name=display_name)
    except ValueError as err:
        raise HTTPException(status_code=403, detail=str(err)) from err

    org_id = memberships[0].org_id
    access, refresh = await create_session(db, user.id, org_id, settings)
    await record_audit(
        db,
        org_id=org_id,
        user_id=user.id,
        action="auth.login",
        payload={"provider": provider},
    )

    response = RedirectResponse(f"{settings.WEB_BASE_URL.rstrip('/')}/", status_code=302)
    set_session_cookies(response, access, refresh, settings)
    response.delete_cookie(
        STATE_COOKIE,
        path="/",
        secure=settings.AUTH_COOKIE_SECURE,
        samesite="none" if provider == "apple" else "lax",
        httponly=True,
    )
    return response


@router.get("/me", response_model=MeResponse)
async def get_me(
    ctx: Annotated[AuthContext, Depends(require_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MeResponse:
    return await _me_payload(db, ctx)


@router.post("/refresh")
async def refresh_session(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> dict[str, str]:
    raw_refresh = request.cookies.get(REFRESH_COOKIE)
    if not raw_refresh:
        raise HTTPException(status_code=401, detail="Missing refresh token.")
    session = await db.scalar(
        select(AuthSession).where(
            AuthSession.refresh_token_hash == hash_token(raw_refresh),
            AuthSession.revoked_at.is_(None),
        )
    )
    if session is None or session.refresh_expires_at <= datetime.now(UTC):
        raise HTTPException(status_code=401, detail="Refresh token expired or revoked.")
    access, refresh = await rotate_session(db, session, settings)
    response = Response(status_code=204)
    set_session_cookies(response, access, refresh, settings)
    return response


@router.post("/logout")
async def logout(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Response:
    raw = request.cookies.get(ACCESS_COOKIE) or request.cookies.get(REFRESH_COOKIE)
    if raw:
        digest = hash_token(raw)
        session = await db.scalar(
            select(AuthSession).where(
                (AuthSession.access_token_hash == digest)
                | (AuthSession.refresh_token_hash == digest)
            )
        )
        if session is not None and session.revoked_at is None:
            session.revoked_at = datetime.now(UTC)
            await record_audit(
                db,
                org_id=session.active_org_id,
                user_id=session.user_id,
                action="auth.logout",
            )
    response = Response(status_code=204)
    clear_session_cookies(response, settings)
    return response


@router.post("/switch-org", response_model=MeResponse)
async def switch_organization(
    body: SwitchOrgRequest,
    ctx: Annotated[AuthContext, Depends(require_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MeResponse:
    membership = await db.scalar(
        select(Membership).where(
            Membership.org_id == body.org_id, Membership.user_id == ctx.user.id
        )
    )
    if membership is None:
        raise HTTPException(status_code=403, detail="Not a member of the requested organization.")
    ctx.session.active_org_id = body.org_id
    await db.commit()
    await record_audit(db, org_id=body.org_id, user_id=ctx.user.id, action="auth.switch_org")
    refreshed = AuthContext(
        user=ctx.user, session=ctx.session, org_id=body.org_id, role=membership.role
    )
    return await _me_payload(db, refreshed)


@router.post("/organizations", response_model=MeResponse, status_code=201)
async def create_organization(
    body: CreateOrgRequest,
    ctx: Annotated[AuthContext, Depends(require_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MeResponse:
    if await db.scalar(select(Organization.id).where(Organization.slug == body.slug)) is not None:
        raise HTTPException(status_code=409, detail="Organization slug already in use.")
    org = Organization(name=body.name.strip(), slug=body.slug.strip())
    db.add(org)
    await db.flush()
    db.add(Membership(org_id=org.id, user_id=ctx.user.id, role="owner"))
    ctx.session.active_org_id = org.id
    await db.commit()
    await record_audit(
        db, org_id=org.id, user_id=ctx.user.id, action="org.create", target_id=str(org.id)
    )
    refreshed = AuthContext(user=ctx.user, session=ctx.session, org_id=org.id, role="owner")
    return await _me_payload(db, refreshed)


@router.get("/members", response_model=list[MemberDTO])
async def list_members(
    ctx: Annotated[AuthContext, Depends(require_roles(*ALL_ROLES))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[MemberDTO]:
    rows = (
        await db.execute(
            select(Membership, User)
            .join(User, User.id == Membership.user_id)
            .where(Membership.org_id == ctx.org_id)
            .order_by(User.email)
        )
    ).all()
    return [
        MemberDTO(
            membership_id=membership.id,
            user_id=user.id,
            email=user.email,
            name=user.name,
            role=membership.role,
            created_at=membership.created_at,
        )
        for membership, user in rows
    ]


@router.post("/invitations", response_model=InvitationDTO, status_code=201)
async def invite_member(
    body: InviteMemberRequest,
    ctx: Annotated[AuthContext, Depends(require_roles(*ADMIN_ROLES))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> InvitationDTO:
    email = body.email.strip().lower()
    existing = await db.scalar(
        select(OrgInvitation.id).where(
            OrgInvitation.org_id == ctx.org_id, OrgInvitation.email == email
        )
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="Invitation already exists for this email.")
    user = await db.scalar(select(User).where(User.email == email))
    if user is not None:
        already = await db.scalar(
            select(Membership.id).where(
                Membership.org_id == ctx.org_id, Membership.user_id == user.id
            )
        )
        if already is not None:
            raise HTTPException(status_code=409, detail="User is already a member.")
    invite = OrgInvitation(
        org_id=ctx.org_id,
        email=email,
        role=body.role,
        invited_by=ctx.user.id,
        token_hash=hash_token(new_token()),
        expires_at=datetime.now(UTC) + timedelta(days=7),
    )
    db.add(invite)
    await db.commit()
    await record_audit(
        db,
        org_id=ctx.org_id,
        user_id=ctx.user.id,
        action="org.invite",
        target_type="invitation",
        target_id=str(invite.id),
        payload={"email": email, "role": body.role},
    )
    return InvitationDTO(
        id=invite.id,
        org_id=invite.org_id,
        email=invite.email,
        role=invite.role,
        expires_at=invite.expires_at,
        accepted_at=invite.accepted_at,
    )


@router.patch("/members/{membership_id}", response_model=MemberDTO)
async def change_member_role(
    membership_id: int,
    body: UpdateMemberRoleRequest,
    ctx: Annotated[AuthContext, Depends(require_roles(*ADMIN_ROLES))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MemberDTO:
    membership = await db.get(Membership, membership_id)
    if membership is None or membership.org_id != ctx.org_id:
        raise HTTPException(status_code=404, detail="Membership not found.")
    if membership.role == "owner" and body.role != "owner":
        owners = (
            (
                await db.execute(
                    select(Membership.id).where(
                        Membership.org_id == ctx.org_id, Membership.role == "owner"
                    )
                )
            )
            .scalars()
            .all()
        )
        if len(owners) <= 1:
            raise HTTPException(status_code=400, detail="Cannot demote the last owner.")
    membership.role = body.role
    user = await db.get(User, membership.user_id)
    await db.commit()
    await record_audit(
        db,
        org_id=ctx.org_id,
        user_id=ctx.user.id,
        action="org.member_role_changed",
        target_type="membership",
        target_id=str(membership.id),
        payload={"role": body.role},
    )
    return MemberDTO(
        membership_id=membership.id,
        user_id=user.id,
        email=user.email,
        name=user.name,
        role=membership.role,
        created_at=membership.created_at,
    )


@router.delete("/members/{membership_id}", status_code=204)
async def remove_member(
    membership_id: int,
    ctx: Annotated[AuthContext, Depends(require_roles(*ADMIN_ROLES))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Response:
    membership = await db.get(Membership, membership_id)
    if membership is None or membership.org_id != ctx.org_id:
        raise HTTPException(status_code=404, detail="Membership not found.")
    if membership.role == "owner":
        owners = (
            (
                await db.execute(
                    select(Membership.id).where(
                        Membership.org_id == ctx.org_id, Membership.role == "owner"
                    )
                )
            )
            .scalars()
            .all()
        )
        if len(owners) <= 1:
            raise HTTPException(status_code=400, detail="Cannot remove the last owner.")
    await db.delete(membership)
    await db.commit()
    await record_audit(
        db,
        org_id=ctx.org_id,
        user_id=ctx.user.id,
        action="org.member_removed",
        target_type="membership",
        target_id=str(membership_id),
    )
    return Response(status_code=204)
