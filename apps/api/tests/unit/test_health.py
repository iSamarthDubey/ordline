"""Basic liveness unit test for deterministic Core API."""

from src.main import health


async def test_api_health_returns_ok() -> None:
    payload = await health()
    assert payload == {"status": "ok", "service": "api"}
