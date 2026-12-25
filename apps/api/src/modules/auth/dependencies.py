"""Session-based authentication, organization RBAC, and client tenant isolation."""

import hmac
import json
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings, get_settings
from src.core.db import get_db
from src.modules.auth.models import AuthSession, Membership, User
from src.modules.auth.service import ACCESS_COOKIE, hash_token

ALL_ROLES = ("owner", "admin", "preparer", "reviewer")
ADMIN_ROLES = ("owner", "admin")
REVIEW_ROLES = ("owner", "admin", "reviewer")
WRITE_ROLES = ("owner", "admin", "preparer")
APPROVE_ROLES = ("owner", "admin", "reviewer")
AUTH_ORG_KEY = "ordline.org_id"


@dataclass(frozen=True)
class AuthContext:
    user: User
    session: AuthSession
    org_id: int | None
    role: str | None


async def resolve_session_context(request: Request, db: AsyncSession) -> AuthContext | None:
    """Resolve an active user session from HttpOnly cookie or Bearer session token."""
    token = request.cookies.get(ACCESS_COOKIE)
    if not token:
        auth_header = request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.removeprefix("Bearer ").strip()
    if not token:
        return None

    session = await db.scalar(
        select(AuthSession).where(
            AuthSession.access_token_hash == hash_token(token),
            AuthSession.revoked_at.is_(None),
        )
    )
    if session is None or session.expires_at <= datetime.now(UTC):
        return None

    user = await db.get(User, session.user_id)
    if user is None or not user.is_active:
        return None

    role: str | None = None
    org_id = session.active_org_id
    if org_id is not None:
        membership = await db.scalar(
            select(Membership).where(Membership.org_id == org_id, Membership.user_id == user.id)
        )
        if membership is None:
            org_id = None
        else:
            role = membership.role
    return AuthContext(user=user, session=session, org_id=org_id, role=role)


async def require_user(
    request: Request, db: Annotated[AsyncSession, Depends(get_db)]
) -> AuthContext:
    """Require a valid, unrevoked HttpOnly session cookie (or Bearer session token)."""
    ctx = await resolve_session_context(request, db)
    if ctx is None:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return ctx


def require_roles(*roles: str) -> Callable:
    allowed = set(roles)

    async def _dependency(ctx: Annotated[AuthContext, Depends(require_user)]) -> AuthContext:
        if ctx.org_id is None or ctx.role not in allowed:
            raise HTTPException(status_code=403, detail="Insufficient organization role.")
        return ctx

    return _dependency


async def require_client_access(client_id: int, ctx: AuthContext, db: AsyncSession) -> None:
    """Ensure the client belongs to the authenticated user's active organization."""
    from src.modules.clients.models import ClientWorkspace

    if ctx.org_id is None:
        raise HTTPException(status_code=403, detail="No active organization selected.")
    client = await db.get(ClientWorkspace, client_id)
    if client is None or client.org_id != ctx.org_id:
        raise HTTPException(status_code=404, detail="Client workspace not found.")


def extract_client_id(request: Request, raw_body: bytes) -> int | None:
    candidate: object = request.path_params.get("client_id") or request.query_params.get(
        "client_id"
    )
    if candidate is None and raw_body and "json" in request.headers.get("content-type", "").lower():
        try:
            payload = json.loads(raw_body)
            if isinstance(payload, dict):
                candidate = payload.get("client_id")
        except (ValueError, UnicodeDecodeError):
            return None
    if isinstance(candidate, bool) or candidate is None:
        return None
    try:
        return int(candidate)
    except (TypeError, ValueError):
        return None


def authorize_org_request(request: Request, ctx: AuthContext) -> AuthContext:
    """Enforce active org selection and role-based permissions for a route."""
    if ctx.org_id is None or ctx.role is None:
        raise HTTPException(status_code=403, detail="No active organization selected.")
    method = request.method.upper()
    path = request.url.path
    if method in ("GET", "HEAD", "OPTIONS"):
        return ctx
    if path in ("/api/v1/accounting/vouchers/approve", "/api/v1/accounting/vouchers/reject"):
        if ctx.role not in APPROVE_ROLES:
            raise HTTPException(status_code=403, detail="Insufficient organization role.")
    elif ctx.role not in WRITE_ROLES:
        raise HTTPException(status_code=403, detail="Insufficient organization role.")
    return ctx


async def require_org_access(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthContext | None:
    """Enforce SSO session, org role, and client tenant boundary on workbench routes.

    Local workspace mode: when no user session is present, fall back to the
    default workspace org so the app works without sign-in/sign-up.
    """
    ctx = await resolve_session_context(request, db)
    if ctx is None:
        # Machine-to-machine connector calls may use the configured service token.
        expected = settings.API_AUTH_TOKEN.strip()
        authorization = request.headers.get("authorization", "")
        path = request.url.path
        if (
            expected
            and path.startswith("/api/v1/connectors/")
            and authorization.startswith("Bearer ")
            and hmac.compare_digest(authorization.removeprefix("Bearer ").strip(), expected)
        ):
            request.state.auth = None
            return None

        from src.modules.auth.models import Organization

        org_id = await db.scalar(select(Organization.id).where(Organization.slug == "local-dev"))
        if org_id is None:
            org_id = await db.scalar(select(Organization.id).order_by(Organization.id))
        if org_id is None:
            raise HTTPException(status_code=503, detail="No workspace organization is configured.")
        request.state.auth = None
        db.info[AUTH_ORG_KEY] = org_id
        return None

    authorize_org_request(request, ctx)

    method = request.method.upper()
    raw_body = await request.body() if method not in ("GET", "HEAD", "OPTIONS") else b""
    client_id = extract_client_id(request, raw_body)
    if client_id is not None:
        await require_client_access(client_id, ctx, db)

    request.state.auth = ctx
    db.info[AUTH_ORG_KEY] = ctx.org_id
    return ctx
