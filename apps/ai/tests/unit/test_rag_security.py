"""Unit tests for RAG Zero-Trust PII masking and Bearer token authentication."""

import pytest
from fastapi import HTTPException

from src.core.config import Settings
from src.core.pii import mask_sensitive_identifiers
from src.core.security import require_ai_token
from src.modules.rag.providers import LexicalFallbackReranker
from src.modules.rag.service import HybridRagService


class _CapturingEmbedder:
    def __init__(self) -> None:
        self.embedded_docs: list[list[str]] = []
        self.queries: list[str] = []

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        self.embedded_docs.append(texts)
        return [[0.1] * 768 for _ in texts]

    async def embed_query(self, text: str) -> list[float]:
        self.queries.append(text)
        return [0.1] * 768


class _EmptyScalars:
    def all(self):
        return []


class _StubSession:
    def __init__(self) -> None:
        self.committed = False

    async def execute(self, _stmt, _params=None):
        return object()

    async def scalars(self, _stmt):
        return _EmptyScalars()

    async def commit(self) -> None:
        self.committed = True


def test_mask_sensitive_identifiers_redacts_pan_aadhaar_and_account() -> None:
    raw = "NEFT ABCDE1234F AC 123456789012 AADHAAR 1234 5678 9012"
    masked = mask_sensitive_identifiers(raw)
    assert "ABCDE1234F" not in masked
    assert "123456789012" not in masked
    assert "1234 5678 9012" not in masked
    assert "XXXXX1234F" in masked
    assert "XXXXXX9012" in masked


async def test_client_memory_feedback_and_search_mask_pii() -> None:
    session = _StubSession()
    embedder = _CapturingEmbedder()
    service = HybridRagService(
        session, embedder, LexicalFallbackReranker()  # type: ignore[arg-type]
    )

    await service.record_client_mapping_feedback(
        client_id=1,
        vendor_name="Vendor ABCDE1234F",
        narration_pattern="NEFT 123456789012 RENT",
        tally_ledger="Rent Expense",
        gst_treatment="None",
        tds_section="194I_LAND",
        notes="Aadhaar 1234 5678 9012",
    )
    stored_text = embedder.embedded_docs[0][0]
    assert "ABCDE1234F" not in stored_text
    assert "123456789012" not in stored_text
    assert "1234 5678 9012" not in stored_text

    res = await service.search(
        "NEFT ABCDE1234F 123456789012 RENT",
        client_id=1,
        scopes=("client_memory",),
    )
    assert "ABCDE1234F" not in res.normalized_query
    assert "123456789012" not in res.normalized_query
    assert "ABCDE1234F" not in embedder.queries[0]


async def test_require_ai_token_enforces_bearer_when_configured() -> None:
    open_settings = Settings(AI_AUTH_TOKEN="")
    await require_ai_token(open_settings, authorization=None)

    locked = Settings(AI_AUTH_TOKEN="secret-token")
    with pytest.raises(HTTPException) as missing:
        await require_ai_token(locked, authorization=None)
    assert missing.value.status_code == 401

    with pytest.raises(HTTPException) as wrong:
        await require_ai_token(locked, authorization="Bearer wrong")
    assert wrong.value.status_code == 403

    await require_ai_token(locked, authorization="Bearer secret-token")
