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


def test_knowledge_pack_status_and_sync_endpoints(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient

    from src.core.db import get_db
    from src.main import app
    from src.modules.rag import api as rag_api
    from src.modules.rag.service import RagIngestSummary

    class _StatusScalarResult:
        def __init__(self, value: int) -> None:
            self._value = value

        def scalar_one(self) -> int:
            return self._value

    class _StatusListResult:
        def __init__(self, items: list[str]) -> None:
            self._items = items

        def scalars(self) -> "_StatusListResult":
            return self

        def all(self) -> list[str]:
            return self._items

    class _StatusDb:
        def __init__(self) -> None:
            self.calls = 0

        async def execute(self, _stmt: object) -> object:
            self.calls += 1
            if self.calls == 1:
                return _StatusScalarResult(26)
            return _StatusListResult(["2026.12.0"])

    async def _fake_sync_all(
        _service: object, repo: str, pack_ids: tuple[str, ...], *, force: bool = False
    ) -> list[RagIngestSummary]:
        assert repo == "iSamarthDubey/ordline"
        assert pack_ids == ()
        assert force is True
        return [
            RagIngestSummary(
                submitted=26,
                unique_processed=26,
                scope_keys=("statutory_law",),
                deactivated=0,
            )
        ]

    monkeypatch.setattr(rag_api, "sync_all_latest_packs", _fake_sync_all)
    app.dependency_overrides[get_db] = lambda: _StatusDb()
    app.dependency_overrides[rag_api._rag_service] = lambda: object()
    try:
        client = TestClient(app)
        status_resp = client.get("/api/v1/rag/packs/status")
        assert status_resp.status_code == 200
        status_json = status_resp.json()
        assert status_json["active_chunks"] == 26
        assert status_json["pack_versions"] == ["2026.12.0"]
        assert status_json["pack_repo"] == "iSamarthDubey/ordline"
        assert status_json["auto_sync_enabled"] is True

        bad_resp = client.post(
            "/api/v1/rag/packs/sync", json={"release_url": "ftp://invalid.example"}
        )
        assert bad_resp.status_code == 422

        ok_resp = client.post("/api/v1/rag/packs/sync", json={})
        assert ok_resp.status_code == 200, ok_resp.text
        assert ok_resp.json()["unique_processed"] == 26
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_discover_latest_pack_releases_skips_drafts_and_scales_multiple_packs() -> None:
    from src.modules.rag.packs import discover_latest_pack_releases

    releases = [
        {"tag_name": "pack-india-statutory-v2027.01.0", "draft": True, "prerelease": False},
        {"tag_name": "v0.1.0", "draft": False, "prerelease": False},
        {"tag_name": "pack-india-statutory-v2026.12.1", "draft": False, "prerelease": False},
        {"tag_name": "pack-india-statutory-v2026.12.0", "draft": False, "prerelease": False},
        {"tag_name": "pack-gst-case-law-v2026.12.0", "draft": False, "prerelease": False},
    ]

    def handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=releases)

    discovered = await discover_latest_pack_releases(
        "iSamarthDubey/ordline",
        transport=httpx.MockTransport(handler),
    )
    assert discovered == [
        (
            "india-statutory",
            "2026.12.1",
            "https://github.com/iSamarthDubey/ordline/releases/download/pack-india-statutory-v2026.12.1",
        ),
        (
            "gst-case-law",
            "2026.12.0",
            "https://github.com/iSamarthDubey/ordline/releases/download/pack-gst-case-law-v2026.12.0",
        ),
    ]


def test_rag_ask_conversational_without_candidates(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient

    from src.core.db import get_db
    from src.main import app
    from src.modules.rag import api as rag_api
    from src.modules.rag.protocols import RagSearchResult

    class _FakeActsResult:
        def scalars(self) -> "_FakeActsResult":
            return self

        def all(self) -> list[str]:
            return ["India GST (2026.12.0)", "India TDS (2026.12.0)"]

    class _FakeDb:
        async def execute(self, _stmt: object) -> _FakeActsResult:
            return _FakeActsResult()

    class _FakeRagService:
        async def search(self, query: str, **_kwargs: object) -> RagSearchResult:
            return RagSearchResult(
                normalized_query=query,
                candidates=[],
                needs_human_review=True,
                max_score=0.0,
            )

    captured_payload: dict[str, object] = {}

    class _FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, object]:
            return {"choices": [{"message": {"content": "I can help with India GST & TDS."}}]}

    class _FakeAsyncClient:
        def __init__(self, **_kwargs: object) -> None:
            pass

        async def __aenter__(self) -> "_FakeAsyncClient":
            return self

        async def __aexit__(self, *_args: object) -> None:
            return None

        async def post(self, _url: str, **kwargs: object) -> _FakeResponse:
            captured_payload.update(kwargs["json"])  # type: ignore[arg-type]
            return _FakeResponse()

    monkeypatch.setattr(rag_api.httpx, "AsyncClient", _FakeAsyncClient)
    app.dependency_overrides[get_db] = lambda: _FakeDb()
    app.dependency_overrides[rag_api._rag_service] = lambda: _FakeRagService()
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/rag/ask",
            headers={
                "X-LLM-API-Key": "sk-test",
                "X-LLM-Base-URL": "https://api.groq.com/openai/v1",
                "X-LLM-Model": "llama-3.3-70b-versatile",
            },
            json={
                "query": "what do you know?",
                "history": [{"role": "user", "content": "hi"}],
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["grounded_via_llm"] is True
        assert data["answer"] == "I can help with India GST & TDS."
        assert len(captured_payload["messages"]) == 3  # type: ignore[arg-type]

        stream_resp = client.post(
            "/api/v1/rag/ask/stream",
            json={"query": "what do you know?"},
        )
        assert stream_resp.status_code == 200
        assert "event: evidence" in stream_resp.text
        assert "event: delta" in stream_resp.text
        assert "event: done" in stream_resp.text
    finally:
        app.dependency_overrides.clear()
