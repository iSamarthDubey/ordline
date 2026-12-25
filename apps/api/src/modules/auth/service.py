"""Session lifecycle, OIDC identity resolution, and audit logging."""

import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings
from src.modules.auth.models import (
    AuditEvent,
    AuthIdentity,
    AuthSession,
    Membership,
    Organization,
    OrgInvitation,
    User,
)

ACCESS_COOKIE = "ordline_access"
REFRESH_COOKIE = "ordline_refresh"
STATE_COOKIE = "ordline_oidc_state"


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(48)


def set_session_cookies(response: Response, access: str, refresh: str, settings: Settings) -> None:
    common = {
        "httponly": True,
        "secure": settings.AUTH_COOKIE_SECURE,
        "samesite": "lax",
        "path": "/",
    }
    response.set_cookie(
        ACCESS_COOKIE,
        access,
        max_age=max(60, settings.AUTH_SESSION_HOURS * 3600),
        **common,
    )
    response.set_cookie(
        REFRESH_COOKIE,
        refresh,
        max_age=max(60, settings.AUTH_REFRESH_DAYS * 86400),
        **common,
    )


def clear_session_cookies(response: Response, settings: Settings) -> None:
    for name in (ACCESS_COOKIE, REFRESH_COOKIE, STATE_COOKIE):
        response.delete_cookie(
            name,
            path="/",
            secure=settings.AUTH_COOKIE_SECURE,
            samesite="lax",
            httponly=True,
        )


async def create_session(
    db: AsyncSession, user_id: int, org_id: int | None, settings: Settings
) -> tuple[str, str]:
    access = new_token()
    refresh = new_token()
    now = datetime.now(UTC)
    db.add(
        AuthSession(
            user_id=user_id,
            active_org_id=org_id,
            access_token_hash=hash_token(access),
            refresh_token_hash=hash_token(refresh),
            expires_at=now + timedelta(hours=max(1, settings.AUTH_SESSION_HOURS)),
            refresh_expires_at=now + timedelta(days=max(1, settings.AUTH_REFRESH_DAYS)),
        )
    )
    await db.commit()
    return access, refresh


async def rotate_session(
    db: AsyncSession, session: AuthSession, settings: Settings
) -> tuple[str, str]:
    access = new_token()
    refresh = new_token()
    now = datetime.now(UTC)
    session.access_token_hash = hash_token(access)
    session.refresh_token_hash = hash_token(refresh)
    session.expires_at = now + timedelta(hours=max(1, settings.AUTH_SESSION_HOURS))
    session.refresh_expires_at = now + timedelta(days=max(1, settings.AUTH_REFRESH_DAYS))
    await db.commit()
    return access, refresh


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:40]
    return slug or "org"


async def _unique_org_slug(db: AsyncSession, base: str) -> str:
    candidate = base
    suffix = 1
    while (
        await db.scalar(select(Organization.id).where(Organization.slug == candidate))
    ) is not None:
        suffix += 1
        candidate = f"{base[:34]}-{suffix}"
    return candidate


async def record_audit(
    db: AsyncSession,
    *,
    org_id: int | None,
    user_id: int | None,
    action: str,
    target_type: str | None = None,
    target_id: str | None = None,
    payload: dict | None = None,
) -> None:
    db.add(
        AuditEvent(
            org_id=org_id,
            user_id=user_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            payload=payload,
        )
    )
    await db.commit()


async def _accept_pending_invitations(db: AsyncSession, user: User, email: str) -> None:
    invites = list(
        (await db.execute(select(OrgInvitation).where(OrgInvitation.email == email)))
        .scalars()
        .all()
    )
    for invite in invites:
        existing = await db.scalar(
            select(Membership.id).where(
                Membership.org_id == invite.org_id, Membership.user_id == user.id
            )
        )
        if existing is None:
            db.add(Membership(org_id=invite.org_id, user_id=user.id, role=invite.role))
        invite.accepted_at = datetime.now(UTC)


async def resolve_oidc_user(
    db: AsyncSession, provider: str, claims: dict, *, display_name: str | None = None
) -> tuple[User, list[Membership]]:
    """Map a verified OIDC identity to a user, accept invites, or bootstrap an org."""
    subject = str(claims.get("sub") or "").strip()
    email = str(claims.get("email") or "").strip().lower()
    name = str(
        claims.get("name") or claims.get("preferred_username") or display_name or email
    ).strip()[:200]
    if not subject or not email or claims.get("email_verified") not in (True, "true"):
        raise ValueError("Identity provider did not supply a verified email and subject.")

    identity = await db.scalar(
        select(AuthIdentity).where(
            AuthIdentity.provider == provider, AuthIdentity.provider_subject == subject
        )
    )
    if identity is not None:
        user = await db.get(User, identity.user_id)
        if user is None or not user.is_active:
            raise ValueError("User account is inactive.")
        user.last_login_at = datetime.now(UTC)
    else:
        user = await db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(email=email, name=name, last_login_at=datetime.now(UTC))
            db.add(user)
            await db.flush()
        elif not user.is_active:
            raise ValueError("User account is inactive.")
        db.add(AuthIdentity(user_id=user.id, provider=provider, provider_subject=subject))
        await db.flush()

    # Accept any pending invitations addressed to this verified email.
    await _accept_pending_invitations(db, user, email)
    await db.commit()

    memberships = list(
        (await db.execute(select(Membership).where(Membership.user_id == user.id))).scalars().all()
    )
    if not memberships:
        local_part = email.split("@", 1)[0]
        org = Organization(
            name=f"{name}'s Firm" if name else "Ordline Firm",
            slug=await _unique_org_slug(db, _slugify(local_part)),
        )
        db.add(org)
        await db.flush()
        membership = Membership(org_id=org.id, user_id=user.id, role="owner")
        db.add(membership)
        await db.commit()
        memberships = [membership]

    return user, memberships


async def resolve_dev_user(
    db: AsyncSession, email: str, name: str | None = None
) -> tuple[User, list[Membership]]:
    """Development-only local sign-in that adopts the backfilled local-dev workspace."""
    normalized = email.strip().lower()
    display_name = (name or normalized.split("@", 1)[0]).strip()[:200]
    user = await db.scalar(select(User).where(User.email == normalized))
    if user is None:
        user = User(email=normalized, name=display_name, last_login_at=datetime.now(UTC))
        db.add(user)
        await db.flush()
    elif not user.is_active:
        raise ValueError("User account is inactive.")
    else:
        user.last_login_at = datetime.now(UTC)

    await _accept_pending_invitations(db, user, normalized)
    memberships = list(
        (await db.execute(select(Membership).where(Membership.user_id == user.id))).scalars().all()
    )
    if not memberships:
        local_org = await db.scalar(select(Organization).where(Organization.slug == "local-dev"))
        local_members = (
            await db.scalar(select(Membership.id).where(Membership.org_id == local_org.id))
            if local_org is not None
            else None
        )
        if local_org is not None and local_members is None:
            org = local_org
        else:
            org = Organization(
                name=f"{display_name}'s Firm",
                slug=await _unique_org_slug(db, _slugify(normalized.split("@", 1)[0])),
            )
            db.add(org)
            await db.flush()
        membership = Membership(org_id=org.id, user_id=user.id, role="owner")
        db.add(membership)
        await db.commit()
        memberships = [membership]
    else:
        await db.commit()
    return user, memberships
