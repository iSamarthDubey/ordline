"""Unit tests for Knowledge Pack loading, pre-embedding, SHA-256 verification, and sync."""

from pathlib import Path

import httpx
import pytest

from src.modules.rag.packs import (
    KnowledgePackManifest,
    build_preembedded_pack,
    load_pack_chunks,
    sync_pack_from_url,
    sync_pack_to_db,
)
from src.modules.rag.providers import HashedBoWEmbeddingProvider, LexicalFallbackReranker
from src.modules.rag.service import HybridRagService


class _FakeDbSession:
    def __init__(self) -> None:
        self.executions = 0
        self.commits = 0

    async def execute(self, _stmt) -> None:
        self.executions += 1

    async def commit(self) -> None:
        self.commits += 1


async def test_load_build_and_sync_india_statutory_pack(tmp_path: Path) -> None:
    pack_dir = (
        Path(__file__).resolve().parents[4] / "knowledge-packs" / "india-statutory"
    )
    manifest, chunks = load_pack_chunks(pack_dir)
    assert manifest.pack_id == "india-statutory"
    assert manifest.embedding_model == "BAAI/bge-small-en-v1.5"
    assert manifest.embedding_dim == 384
    assert len(chunks) >= 10
    assert all(chunk.scope == "statutory_law" for chunk in chunks)

    embedder = HashedBoWEmbeddingProvider(expected_dim=384)
    embedder.model_name = manifest.embedding_model
    pack_file = tmp_path / "india-statutory.pack.jsonl.gz"
    built_manifest = await build_preembedded_pack(pack_dir, pack_file, embedder)
    assert len(built_manifest.sha256) == 64
    assert pack_file.exists()

    ai_db = _FakeDbSession()
    service = HybridRagService(
        ai_db,  # type: ignore[arg-type]
        embedder,
        LexicalFallbackReranker(),
    )
    summary = await sync_pack_to_db(
        service,
        preembedded_file=pack_file,
        manifest=built_manifest,
    )
    assert summary.submitted == len(chunks)
    assert summary.scope_keys == ("statutory_law",)
    assert ai_db.executions == 2
    assert ai_db.commits == 2


async def test_sync_pack_rejects_tampered_sha256(tmp_path: Path) -> None:
    pack_dir = (
        Path(__file__).resolve().parents[4] / "knowledge-packs" / "india-statutory"
    )
    embedder = HashedBoWEmbeddingProvider(expected_dim=384)
    embedder.model_name = "BAAI/bge-small-en-v1.5"
    pack_file = tmp_path / "india-statutory.pack.jsonl.gz"
    built_manifest = await build_preembedded_pack(pack_dir, pack_file, embedder)
    bad_manifest = KnowledgePackManifest(**{**built_manifest.model_dump(), "sha256": "0" * 64})

    ai_db = _FakeDbSession()
    service = HybridRagService(ai_db, embedder, LexicalFallbackReranker())  # type: ignore[arg-type]
    with pytest.raises(ValueError, match="SHA-256"):
        await sync_pack_to_db(
            service,
            preembedded_file=pack_file,
            manifest=bad_manifest,
        )


async def test_sync_pack_from_url_downloads_and_verifies_sha256(tmp_path: Path) -> None:
    pack_dir = (
        Path(__file__).resolve().parents[4] / "knowledge-packs" / "india-statutory"
    )
    embedder = HashedBoWEmbeddingProvider(expected_dim=384)
    embedder.model_name = "BAAI/bge-small-en-v1.5"
    artifact_name = "india-statutory-2026.12.0.pack.jsonl.gz"
    pack_file = tmp_path / artifact_name
    built_manifest = await build_preembedded_pack(pack_dir, pack_file, embedder)
    pack_bytes = pack_file.read_bytes()
    manifest_json = built_manifest.model_dump_json()

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/manifest.json"):
            return httpx.Response(200, text=manifest_json)
        if request.url.path.endswith(f"/{artifact_name}"):
            return httpx.Response(200, content=pack_bytes)
        return httpx.Response(404)

    ai_db = _FakeDbSession()
    service = HybridRagService(ai_db, embedder, LexicalFallbackReranker())  # type: ignore[arg-type]
    summary = await sync_pack_from_url(
        service,
        "https://github.com/iSamarthDubey/ordline/releases/download/pack-india-v2026.12.0",
        transport=httpx.MockTransport(handler),
    )
    assert summary.unique_processed >= 10
    assert summary.scope_keys == ("statutory_law",)
    assert ai_db.commits == 2
