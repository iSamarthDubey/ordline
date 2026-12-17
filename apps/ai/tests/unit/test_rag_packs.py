"""Unit tests for Knowledge Pack loading, metadata tagging, and soft-deprecation sync."""

from pathlib import Path

import pytest

from src.modules.rag.packs import load_knowledge_pack
from src.modules.rag.providers import LexicalFallbackReranker
from src.modules.rag.service import HybridRagService


class _StubEmbedder:
    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [[0.1] * 1536 for _ in texts]

    async def embed_query(self, text: str) -> list[float]:
        return [0.1] * 1536


class _StubResult:
    def __init__(self, rowcount: int = 0) -> None:
        self.rowcount = rowcount


class _RecordingSession:
    def __init__(self, deactivated_rows: int = 2) -> None:
        self.statements: list[object] = []
        self.commits = 0
        self.deactivated_rows = deactivated_rows

    async def execute(self, stmt) -> _StubResult:
        self.statements.append(stmt)
        if len(self.statements) == 2:
            return _StubResult(rowcount=self.deactivated_rows)
        return _StubResult(rowcount=0)

    async def commit(self) -> None:
        self.commits += 1


def test_load_india_statutory_pack_tags_all_chunks() -> None:
    pack_dir = Path(__file__).resolve().parents[4] / "knowledge-packs" / "india-statutory"
    loaded = load_knowledge_pack(pack_dir)
    assert loaded.manifest.pack_id == "india-statutory"
    assert loaded.manifest.version == "2026.12.0"
    assert loaded.skill_files_count == 10
    assert len(loaded.chunks) == 26
    assert all(
        chunk.scope == "statutory_law" and chunk.client_id is None for chunk in loaded.chunks
    )
    assert all(chunk.metadata["pack_id"] == "india-statutory" for chunk in loaded.chunks)
    assert all(chunk.metadata["pack_version"] == "2026.12.0" for chunk in loaded.chunks)
    assert {chunk.metadata["domain"] for chunk in loaded.chunks} == {
        "gst",
        "tds",
        "income-tax",
    }


def test_load_knowledge_pack_rejects_missing_manifest(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="manifest not found"):
        load_knowledge_pack(tmp_path)


async def test_sync_knowledge_pack_upserts_and_soft_deprecates() -> None:
    pack_dir = Path(__file__).resolve().parents[4] / "knowledge-packs" / "india-statutory"
    session = _RecordingSession(deactivated_rows=3)
    service = HybridRagService(session, _StubEmbedder(), LexicalFallbackReranker())  # type: ignore[arg-type]

    summary = await service.sync_knowledge_pack(pack_dir)
    assert summary.pack_id == "india-statutory"
    assert summary.version == "2026.12.0"
    assert summary.skill_files == 10
    assert summary.upserted == 26
    assert summary.deactivated == 3
    assert session.commits == 2
    assert len(session.statements) == 2
    assert "is_active" in str(session.statements[1])
