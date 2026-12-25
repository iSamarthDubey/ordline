"""OIDC provider discovery, PKCE state signing, and ID token verification."""

import base64
import hashlib
import hmac
import json
import secrets
import time
from dataclasses import dataclass
from urllib.parse import urlencode

import httpx
import jwt
from fastapi import HTTPException

from src.core.config import Settings

DISCOVERY_URLS = {
    "google": "https://accounts.google.com/.well-known/openid-configuration",
    "microsoft": "https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration",
    "apple": "https://appleid.apple.com/.well-known/openid-configuration",
}
PROVIDER_LABELS = {"google": "Google", "microsoft": "Microsoft", "apple": "Apple"}

_DISCOVERY_CACHE: dict[str, tuple[float, dict]] = {}
_JWKS_CACHE: dict[str, tuple[float, dict]] = {}
_CACHE_TTL_SECONDS = 600


@dataclass(frozen=True)
class ProviderConfig:
    id: str
    client_id: str
    client_secret: str
    discovery_url: str


def provider_config(provider: str, settings: Settings) -> ProviderConfig:
    if provider == "google":
        return ProviderConfig(
            id="google",
            client_id=settings.GOOGLE_CLIENT_ID,
            client_secret=settings.GOOGLE_CLIENT_SECRET,
            discovery_url=DISCOVERY_URLS["google"],
        )
    if provider == "microsoft":
        tenant = settings.MICROSOFT_TENANT.strip() or "common"
        return ProviderConfig(
            id="microsoft",
            client_id=settings.MICROSOFT_CLIENT_ID,
            client_secret=settings.MICROSOFT_CLIENT_SECRET,
            discovery_url=DISCOVERY_URLS["microsoft"].format(tenant=tenant),
        )
    if provider == "apple":
        return ProviderConfig(
            id="apple",
            client_id=settings.APPLE_CLIENT_ID,
            client_secret=apple_client_secret(settings),
            discovery_url=DISCOVERY_URLS["apple"],
        )
    raise HTTPException(status_code=404, detail="Unknown identity provider.")


def apple_client_secret(settings: Settings) -> str:
    """Mint Apple's short-lived ES256 client secret from the .p8 private key."""
    client_id = settings.APPLE_CLIENT_ID.strip()
    team_id = settings.APPLE_TEAM_ID.strip()
    key_id = settings.APPLE_KEY_ID.strip()
    private_key = settings.APPLE_PRIVATE_KEY.strip().replace("\\n", "\n")
    if not (client_id and team_id and key_id and private_key):
        return ""
    try:
        now = int(time.time())
        return jwt.encode(
            {
                "iss": team_id,
                "iat": now,
                "exp": now + 1800,
                "aud": "https://appleid.apple.com",
                "sub": client_id,
            },
            private_key,
            algorithm="ES256",
            headers={"kid": key_id},
        )
    except (jwt.PyJWTError, ValueError, TypeError):
        return ""


def is_configured(config: ProviderConfig) -> bool:
    return bool(config.client_id.strip() and config.client_secret.strip())


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def new_pkce_pair() -> tuple[str, str]:
    verifier = _b64url_encode(secrets.token_bytes(32))
    challenge = _b64url_encode(hashlib.sha256(verifier.encode("ascii")).digest())
    return verifier, challenge


def sign_state(payload: dict, secret: str) -> str:
    body = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(
        hmac.new(secret.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    )
    return f"{body}.{sig}"


def verify_state(token: str, secret: str) -> dict:
    try:
        body, sig = token.split(".", 1)
        expected = _b64url_encode(
            hmac.new(secret.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
        )
        if not hmac.compare_digest(sig, expected):
            raise ValueError("Invalid state signature")
        payload = json.loads(_b64url_decode(body))
        if not isinstance(payload, dict) or float(payload.get("expires_at", 0)) < time.time():
            raise ValueError("State expired")
        return payload
    except (ValueError, KeyError, TypeError) as err:
        raise HTTPException(status_code=401, detail="Invalid or expired login state.") from err


async def _fetch_json(url: str, cache: dict, *, headers: dict | None = None) -> dict:
    now = time.time()
    cached = cache.get(url)
    if cached and cached[0] > now:
        return cached[1]
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, headers=headers)
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPError as err:
        raise HTTPException(
            status_code=502, detail=f"Identity provider unavailable: {err}"
        ) from err
    cache[url] = (now + _CACHE_TTL_SECONDS, payload)
    return payload


async def discover(config: ProviderConfig) -> dict:
    return await _fetch_json(config.discovery_url, _DISCOVERY_CACHE)


async def exchange_authorization_code(
    config: ProviderConfig,
    discovery: dict,
    code: str,
    redirect_uri: str,
    code_verifier: str,
) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                discovery["token_endpoint"],
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": redirect_uri,
                    "client_id": config.client_id,
                    "client_secret": config.client_secret,
                    "code_verifier": code_verifier,
                },
            )
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPError as err:
        raise HTTPException(status_code=502, detail=f"Token exchange failed: {err}") from err
    id_token = payload.get("id_token")
    if not isinstance(id_token, str) or not id_token:
        raise HTTPException(status_code=502, detail="Identity provider did not return an ID token.")
    return payload


async def verify_id_token(
    config: ProviderConfig, discovery: dict, id_token: str, nonce: str
) -> dict:
    try:
        header = jwt.get_unverified_header(id_token)
        kid = header.get("kid")
        jwks = await _fetch_json(discovery["jwks_uri"], _JWKS_CACHE)
        keys = [k for k in jwks.get("keys", []) if k.get("kid") == kid]
        if not keys:
            raise ValueError("Signing key not found")
        public_key = jwt.PyJWK(keys[0]).key
        claims = jwt.decode(
            id_token,
            public_key,
            algorithms=["RS256"],
            audience=config.client_id,
            issuer=discovery["issuer"],
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
    except (jwt.PyJWTError, ValueError, KeyError, IndexError) as err:
        raise HTTPException(status_code=401, detail=f"Invalid ID token: {err}") from err
    if claims.get("nonce") != nonce:
        raise HTTPException(status_code=401, detail="ID token nonce mismatch.")
    return claims


def email_is_verified(claims: dict) -> bool:
    value = claims.get("email_verified")
    return value is True or value == "true"


def authorization_url(
    config: ProviderConfig,
    discovery: dict,
    *,
    redirect_uri: str,
    state: str,
    nonce: str,
    code_challenge: str,
    login_hint: str | None = None,
) -> str:
    params = {
        "response_type": "code",
        "client_id": config.client_id,
        "redirect_uri": redirect_uri,
        "scope": "openid email name" if config.id == "apple" else "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
    }
    if config.id == "apple":
        # Apple requires form_post whenever email/name scopes are requested.
        params["response_mode"] = "form_post"
    elif login_hint:
        params["login_hint"] = login_hint
    return f"{discovery['authorization_endpoint']}?{urlencode(params)}"
