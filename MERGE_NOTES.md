# Ordline full merge notes

This archive combines both supplied snapshots:

- **Base:** `ordline.zip` (newer `dev` snapshot — FastEmbed/BYOK/SSE, knowledge-pack auto-sync/release, demo and web updates).
- **Overlay:** `ordline-complete.zip` (original RAG + Core API knowledge registry work), adapted to the newer architecture.

## Features included

### From the newer snapshot (kept as the runtime architecture)
- Hybrid RAG: pgvector + tsvector, RRF, cross-encoder rerank, confidence gate.
- FastEmbed defaults (`BAAI/bge-small-en-v1.5`, 384 dim).
- BYOK LLM overrides, SSE `/ask/stream`, knowledge-pack release/auto-sync flow.
- `knowledge-packs/india-statutory/**` (not deleted).
- Web BFF, demo, CI workflows, env examples.

### From the original RAG work (ported/adapted)
- `apps/ai/src/core/pii.py` — PAN/Aadhaar/bank-account masking.
- `apps/ai/src/core/security.py` — optional Bearer auth (`AI_AUTH_TOKEN`, no-op when empty).
- `apps/ai/src/main.py` — RAG/agent routers protected by `require_ai_token`.
- `apps/ai/src/modules/rag/service.py` — PII masked before embedding/search/client-memory feedback.
- `apps/ai/src/modules/rag/api.py` — PII masked in LLM prompts; citation validation (`[n]` within evidence range) with evidence fallback; accepts `knowledge_document_version_id` from the Core API and stores it in chunk metadata.
- `apps/ai/src/core/config.py` — `AI_AUTH_TOKEN` setting.
- `apps/api/src/core/security.py` — optional Bearer auth (`API_AUTH_TOKEN`, no-op when empty).
- `apps/api/src/core/config.py`, `apps/api/src/main.py` — API auth setting + optional protection on all routers.
- `apps/api/src/modules/knowledge/**` — shared knowledge source/version registry, upload validation, extraction, SHA-256 storage, AI ingestion trigger.
- `apps/api/alembic/versions/*knowledge*` — registry, extraction-artifact, and reviewer-audit migrations.
- `apps/ai/src/modules/rag/seed_pack.py` — adapted to current `sync_pack_to_db` / `load_pack_chunks` APIs; registers a verified version row then syncs chunks.
- Tests: `test_rag_security.py`, `test_rag_citations.py`, and Core API knowledge tests.
- Web BFF token forwarding for Core API and AI service, env examples and docker-compose wiring.

## Deliberately not carried over (conflicts)
- Original RAG version-gated schema migration (`b8ca8de40b68`) — its check constraint requires a version ID on every statutory chunk and conflicts with the newer pack-sync model. The version ID is stored in `metadata_json` instead.
- Original 768-dimension embedding migration (`90a7fac223bf`) — conflicts with the newer 384-dim FastEmbed default.
- Stale API base migration `0001_ca_core_tables` — the newer `0001_core_tables` is used; the knowledge migration was reparented to it.
- `apps/ai/tests/unit/test_rag_api.py` — tests removed A-only API symbols; equivalent evidence behavior is covered by the newer `_format_evidence_fallback` tests.

## Migration chains (single head each)
- AI: `0001_rag_hybrid_index`
- API: `0001_core_tables` → `eb912d1a32ee` → `a17c6d90e251` → `c4e91f2a8b10`

## Excluded
`.git`, `__MACOSX`, `node_modules`, `.next`, `.DS_Store`, `__pycache__`, `.pytest_cache`.

## Validation performed
Validated with Python 3.12 + dev deps: AI `ruff check` clean, `pytest` 49 passed; API `ruff check` clean, `pytest` 96 passed; web `lint`, `typecheck`, and `contracts:check` all pass (generated API/AI contract types regenerated).
