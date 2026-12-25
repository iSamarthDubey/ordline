"""Bearer token authentication dependency for the deterministic Core API."""

import hmac
from typing import Annotated

from fastapi import Depends, Header, HTTPException

from src.core.config import Settings, get_settings


async def require_api_token(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> None:
    """Enforce Bearer token auth on Core API endpoints when API_AUTH_TOKEN is configured."""
    expected = settings.API_AUTH_TOKEN.strip()
    if not expected:
        return
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer authentication token.")
    provided = authorization.removeprefix("Bearer ").strip()
    if not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=403, detail="Invalid authentication token.")
