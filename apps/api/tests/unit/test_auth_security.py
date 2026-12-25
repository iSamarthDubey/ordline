"""Unit coverage for SSO state signing, session cookies, RBAC, and client tenant scope."""

import time
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import HTTPException, Request
from starlette.datastructures import Headers

from src.core.config import Settings
from src.modules.auth.api import enforce_rate_limit
from src.modules.auth.dependencies import AuthContext, authorize_org_request, extract_client_id
from src.modules.auth.models import AuthSession, User
from src.modules.auth.oidc import (
    apple_client_secret,
    authorization_url,
    new_pkce_pair,
    provider_config,
    sign_state,
    verify_state,
)
from src.modules.auth.service import (
    ACCESS_COOKIE,
    REFRESH_COOKIE,
    clear_session_cookies,
    set_session_cookies,
)

SECRET = "test-auth-secret-with-at-least-16-bytes"


def _request(
    method: str = "GET",
    path: str = "/api/v1/clients",
    *,
    headers: dict[str, str] | None = None,
    body: bytes = b"",
    path_params: dict | None = None,
    cookies: dict[str, str] | None = None,
) -> Request:
    scope = {
        "type": "http",
        "http_version": "1.1",
        "method": method,
        "scheme": "http",
        "path": path,
        "raw_path": path.encode(),
        "query_string": b"",
        "headers": Headers(headers or {}).raw,
        "client": ("127.0.0.1", 12345),
        "server": ("testserver", 80),
        "path_params": path_params or {},
        "state": {},
    }
    request = Request(scope)
    if cookies:
        request._cookies = cookies
    if body:
        request._body = body
    return request


def test_apple_client_secret_is_signed_es256_jwt():
    key = ec.generate_private_key(ec.SECP256R1())
    pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode()
    settings = Settings(
        APPLE_CLIENT_ID="com.example.ordline.web",
        APPLE_TEAM_ID="TEAM123",
        APPLE_KEY_ID="KEY123",
        APPLE_PRIVATE_KEY=pem.replace("\n", r"\n"),
    )
    config = provider_config("apple", settings)
    assert config.discovery_url == "https://appleid.apple.com/.well-known/openid-configuration"
    claims = jwt.decode(
        config.client_secret,
        key.public_key(),
        algorithms=["ES256"],
        audience="https://appleid.apple.com",
        issuer="TEAM123",
    )
    assert claims["sub"] == "com.example.ordline.web"
    assert jwt.get_unverified_header(config.client_secret)["kid"] == "KEY123"
    assert not apple_client_secret(Settings(APPLE_CLIENT_ID="com.example.ordline.web"))


def test_apple_authorization_url_uses_form_post_and_name_scope():
    config = provider_config("apple", Settings())
    url = authorization_url(
        config,
        {"authorization_endpoint": "https://appleid.apple.com/auth/authorize"},
        redirect_uri="https://ordline.example/api/v1/auth/callback/apple",
        state="state",
        nonce="nonce",
        code_challenge="challenge",
        login_hint="ca@yourfirm.com",
    )
    assert "response_mode=form_post" in url
    assert "scope=openid+email+name" in url
    assert "login_hint" not in url
    assert "code_challenge_method=S256" in url


def test_authorization_url_passes_optional_login_hint():
    base = "https://idp.example/authorize"
    discovery = {"authorization_endpoint": base}
    common = dict(
        redirect_uri="https://ordline.example/api/v1/auth/callback/google",
        state="state",
        nonce="nonce",
        code_challenge="challenge",
    )
    assert "login_hint" not in authorization_url(MagicMock(), discovery, **common)
    url = authorization_url(MagicMock(), discovery, login_hint="ca@yourfirm.com", **common)
    assert "login_hint=ca%40yourfirm.com" in url
    assert "code_challenge_method=S256" in url


def test_pkce_verifier_and_challenge_are_distinct_and_urlsafe():
    verifier, challenge = new_pkce_pair()
    assert verifier != challenge
    assert "=" not in verifier and "=" not in challenge


def test_sign_state_verifies_and_rejects_tampering():
    token = sign_state({"state": "abc", "expires_at": time.time() + 60}, SECRET)
    assert verify_state(token, SECRET)["state"] == "abc"
    with pytest.raises(HTTPException) as exc:
        verify_state(token[:-1] + ("A" if token[-1] != "A" else "B"), SECRET)
    assert exc.value.status_code == 401


def test_sign_state_rejects_expiry():
    token = sign_state({"state": "abc", "expires_at": time.time() - 10}, SECRET)
    with pytest.raises(HTTPException) as exc:
        verify_state(token, SECRET)
    assert exc.value.status_code == 401


def test_session_cookies_are_httponly_and_samesite():
    settings = Settings(AUTH_COOKIE_SECURE=True)
    response = MagicMock()
    set_session_cookies(response, "access", "refresh", settings)
    kwargs_by_name = {call.args[0]: call.kwargs for call in response.set_cookie.call_args_list}
    for name in (ACCESS_COOKIE, REFRESH_COOKIE):
        assert kwargs_by_name[name]["httponly"] is True
        assert kwargs_by_name[name]["secure"] is True
        assert kwargs_by_name[name]["samesite"] == "lax"

    response.reset_mock()
    clear_session_cookies(response, settings)
    assert response.delete_cookie.call_count == 3


def test_rate_limit_blocks_after_threshold():
    request = _request()
    for _ in range(20):
        enforce_rate_limit(request, "unit-test-scope", limit=20)
    with pytest.raises(HTTPException) as exc:
        enforce_rate_limit(request, "unit-test-scope", limit=20)
    assert exc.value.status_code == 429


def _context(role: str = "owner", org_id: int | None = 1) -> AuthContext:
    now = datetime.now(UTC)
    return AuthContext(
        user=User(id=1, email="ca@firm.test", name="CA"),
        session=AuthSession(
            user_id=1,
            active_org_id=org_id,
            access_token_hash="a" * 64,
            refresh_token_hash="b" * 64,
            expires_at=now + timedelta(hours=1),
            refresh_expires_at=now + timedelta(days=1),
        ),
        org_id=org_id,
        role=role,
    )


def test_org_access_rejects_reviewer_for_writes():
    request = _request(
        method="POST",
        path="/api/v1/clients",
        headers={"content-type": "application/json"},
        body=b'{"name":"Test"}',
    )
    with pytest.raises(HTTPException) as exc:
        authorize_org_request(request, _context(role="reviewer"))
    assert exc.value.status_code == 403
    assert authorize_org_request(request, _context(role="preparer")).role == "preparer"


def test_org_access_allows_reviewer_for_approvals_and_reads():
    approve = _request(method="POST", path="/api/v1/accounting/vouchers/approve")
    read = _request(method="GET", path="/api/v1/clients")
    ctx = _context(role="reviewer")
    assert authorize_org_request(approve, ctx).role == "reviewer"
    assert authorize_org_request(read, ctx).role == "reviewer"
    with pytest.raises(HTTPException) as exc:
        authorize_org_request(
            _request(method="POST", path="/api/v1/accounting/vouchers/draft"), ctx
        )
    assert exc.value.status_code == 403


def test_extract_client_id_from_body_path_and_query():
    body = _request(
        method="POST",
        path="/api/v1/accounting/vouchers/draft",
        headers={"content-type": "application/json"},
        body=b'{"client_id":42,"voucher_date":"20260101"}',
    )
    assert extract_client_id(body, body._body) == 42
    path = _request(method="GET", path="/api/v1/clients/7/rules", path_params={"client_id": "7"})
    assert extract_client_id(path, b"") == 7
