# Ordline — Master Architecture & Engineering Standard

**Product:** Ordline — AI-Native Accounting, Reconciliation & Statutory Compliance Workbench (India-First)  
**Architecture Style:** Modular Monorepo — Deterministic Core (`apps/api`) + Isolated AI/RAG Runtime (`apps/ai`) + Outbound ERP Connectors (`apps/connectors`) + Frontend (`apps/web`)

---

## 1. Repository Layout

```text
.
├── docs/                     # Architecture specs & ADRs
├── pages/                    # Static Ordline landing page (`index.html`, `styles.css`, `app.js`)
├── apps/
│   ├── api/                  # Deterministic Core: Clients, Math Gate, Double-Entry Ledger, Recon, Tally XML
│   ├── ai/                   # AI Runtime: OCR/Parsing, 7-Stage Hybrid RAG, LangGraph Agents
│   ├── connectors/           # Outbound ERP Bridge Runtime: core runner + TallyPrime XML (future Busy/Marg)
│   └── web/                  # Next.js Split-Screen Review & Reconciliation Workbench (Next)
├── infra/
│   └── docker-compose.yml    # Local & Self-Hosted stack (Postgres 16 + pgvector, Redis, optional Ollama)
└── Makefile                  # Single-command DX (`make up`, `make test`, `make lint`)
```

---

## 2. Core Architectural Laws (Non-Negotiable)

1. **Zero LLM Math Law:**  
   LLMs never calculate balances, GST taxes, TDS rates, or reconciliation totals. All arithmetic uses Python `Decimal` inside deterministic `engine.py` modules:
   - Bank Statement Gate: `previous_balance - debit + credit == next_balance` on every row.
   - Invoice Gate: `taxable_value + cgst + sgst + igst == total_amount`.
   - Double-Entry Gate: `sum(debits) == sum(credits)`.
2. **Blast-Radius Isolation (`apps/api` vs `apps/ai`):**  
   `apps/api` stays lean, deterministic, and sub-10ms fast. Heavy ML/LLM/OCR dependencies (`langgraph`, `docling`, `rerankers`, `litellm`) live exclusively in `apps/ai`. `apps/ai` never mutates accounting ledgers directly—it creates drafts via governed APIs.
3. **Human-in-the-Loop (HITL) by Default:**  
   AI agents only create `draft` vouchers. A human reviewer approves drafts before they enter the `tally-bridge` sync queue.
4. **Protocol-First External Dependencies:**  
   `EmbeddingProvider`, `Reranker`, `DocumentParser`, and `ConnectorTransport` sit behind Python `Protocol` interfaces—enabling zero-rewrite switching between Cloud APIs and 100% local on-device models (Ollama/BGE).
5. **Dual Deployment (Single-Laptop Self-Hosted OR Cloud SaaS):**  
   - *Self-Hosted / On-Device:* `docker compose up` runs Postgres (`pgvector`), Redis, `api`, `ai`, and `web` on one machine (with optional `local-ai` Ollama profile and direct `localhost:9000` Tally XML).
   - *Cloud SaaS:* Independent containers (`api`, `ai`, `web`) + outbound `connectors` bridge.

---

## 3. Inside `apps/api` & `apps/ai` (Module Discipline)

Every domain module follows a clean 4-part separation (no flat sprawl):
- `api.py` — Thin FastAPI router & Pydantic DTOs (zero business logic).
- `models.py` — SQLAlchemy 2.0 ORM tables + Postgres `CHECK` constraints.
- `service.py` — DB transactions & orchestration.
- `engine.py` — **100% Pure Python (`Decimal`, Pydantic)** with zero DB/HTTP imports.

---

## 4. 7-Stage Industry-Standard Hybrid RAG Pipeline (`apps/ai/src/modules/rag/`)

1. **Contextual Ingestion:** Structure-aware parsing + context header prepended to every chunk (`[Scope | Section | Topic]`). Client mappings stored as structured semantic cards.
2. **Unified Storage:** Single PostgreSQL table (`rag_knowledge_chunks`) with `embedding VECTOR(1536)` (HNSW), `search_tsv TSVECTOR` (GIN), and structured metadata (`client_id`, `scope`, `is_active`).
3. **Strict Pre-Filtering:** Every query filters by `client_id` / `scope` *before* ranking—enforced by DB constraints and query builders so cross-client leakage is impossible.
4. **Hybrid Search + RRF:** Parallel Dense Vector (`<=>`) + BM25 Keyword (`ts_rank_cd`) merged via Reciprocal Rank Fusion (`1 / (60 + rank)`).
5. **Cross-Encoder Reranking:** Top-20 RRF candidates scored jointly by a Cross-Encoder Reranker; only Top-5 proceed.
6. **Confidence Gate:** If max reranker score `< threshold`, route to Human Review or rewrite query—never force-feed noise.
7. **Feedback Flywheel & Evals:** Human-approved voucher mappings upsert immediately into Client Memory RAG + Tier-1 rules; `tests/evals/` tracks Recall@5 on every change.
