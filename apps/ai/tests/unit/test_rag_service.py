"""Unit tests for HybridRagService orchestration, scope pre-filter validation, and batch dedup."""

import pytest

from src.modules.rag.protocols import RagChunkInput
from src.modules.rag.providers import LexicalFallbackReranker
from src.modules.rag.service import HybridRagService


class _StubEmbedder:
    def __init__(self) -> None:
        self.recorded_batches: list[list[str]] = []

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        self.recorded_batches.append(texts)
        return [[0.1] * 1536 for _ in texts]

    async def embed_query(self, text: str) -> list[float]:
        return [0.1] * 1536


class _StubSession:
    def __init__(self) -> None:
        self.executed = 0
        self.committed = False

    async def execute(self, _stmt) -> None:
        self.executed += 1

    async def commit(self) -> None:
        self.committed = True


async def test_ingest_deduplicates_identical_chunks_in_batch() -> None:
    session = _StubSession()
    embedder = _StubEmbedder()
    service = HybridRagService(session, embedder, LexicalFallbackReranker())  # type: ignore[arg-type]

    chunk = RagChunkInput(
        scope="statutory_law",
        client_id=None,
        source_name="gst.md",
        context_header="CGST Act | Sec 17(5)",
        content="Food is blocked.",
    )
    summary = await service.ingest([chunk, chunk])
    assert summary.submitted == 2
    assert summary.unique_processed == 1
    assert len(embedder.recorded_batches[0]) == 1
    assert session.committed is True


async def test_search_rejects_client_memory_without_client_id() -> None:
    service = HybridRagService(_StubSession(), _StubEmbedder(), LexicalFallbackReranker())  # type: ignore[arg-type]
    with pytest.raises(ValueError, match="client_id"):
        await service.search("Zomato lunch", client_id=None, scopes=["client_memory"])


async def test_search_rejects_empty_query() -> None:
    service = HybridRagService(_StubSession(), _StubEmbedder(), LexicalFallbackReranker())  # type: ignore[arg-type]
    with pytest.raises(ValueError, match="empty"):
        await service.search("   ", client_id=1, scopes=["statutory_law"])
