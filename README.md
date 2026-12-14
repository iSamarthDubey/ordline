# Ordline

**Applied AI for compliance teams.**

It is the 9th. Forty client books, each with its own Tally company, and the paperwork
is still a PDF and a spreadsheet. Someone has to type it in.

Ordline reads the papers, recomputes every total in plain Python, and drafts the entry.
Nothing reaches Tally until a human approves it.

---

## What it is

An accounting, reconciliation, and statutory-compliance workbench for Indian
bookkeeping — GST, TDS, bank reconciliation, TallyPrime. One `docker compose` stack on
a laptop, or containers in your own cloud. The arithmetic is deterministic Python; the
agents read paper, propose entries, and stay out of the numbers.

---

## What it actually does

A CA firm closes the same month, for dozens of clients, every month:

- Bank statements arrive as CSV or password-protected PDFs.
- Purchase invoices arrive as text dumps and spreadsheets.
- The GST portal exports GSTR-2B JSON.
- Vendors need TDS computed before Form 26Q is filed.
- Somebody has to type all of it into TallyPrime, ledger by ledger.

We do the parts that machines are good at, and refuses the parts they are not:

| Job | How it is done |
| --- | --- |
| Prove a bank statement adds up | Running-balance continuity check on every row |
| Prove a purchase invoice adds up | `taxable + CGST + SGST + IGST == total` |
| Prove a voucher balances | `sum(debits) == sum(credits)` before anything is drafted |
| Reconcile GSTR-2B against the purchase register | Deterministic matching with tolerance, mismatch classes, Excel export |
| Reconcile bank vs books | Deterministic BRS with unmatched-on-both-sides reporting, Excel export |
| Compute Form 26Q TDS | Section-wise rates, Section 206AA missing-PAN rate, Section 288B rounding |
| Map a bank narration to a Tally ledger | Tier-1 exact rule → hybrid RAG over client memory → guarded LLM → human |
| Get the voucher into TallyPrime | Outbound connector speaks Tally's XML protocol, with GUID-level acknowledgements |
| Keep an audit trail | Canonical SHA-256 digests over every verified payload and every document |

## The rule that shapes the whole codebase

**An LLM never computes a number here.** Not a balance, not a tax rate, not a
reconciliation total, not a TDS shortfall. All arithmetic happens in pure Python
`Decimal` inside `engine.py` modules — no database session, no HTTP client, no model
call. Models are allowed to read messy text and suggest a *label*. They are never
allowed to produce a figure that ends up in a ledger.

Two consequences follow, and they are load-bearing:

1. **The AI runtime cannot write to the books.** `apps/ai` has no ledger access. It
   returns a classification proposal. `apps/api` decides whether that proposal becomes
   a voucher, and it always becomes a `draft`.
2. **Every draft waits for a human.** Approval is an explicit action, and approvals can
   teach the system: a reviewed mapping is written back as a Tier-1 rule and as
   client-memory RAG context, so the next identical narration resolves by exact rule
   instead of by model.

## How a bank row becomes a Tally voucher

```
CSV / PDF ──► Math Gate ──► verified rows ──► Classifier ladder ──► draft voucher
             (Python)                          (AI service)          (status=draft)
                                                                          │
                                          human approve ───────────────────┤
                                                                          ▼
                                                            queued_for_tally
                                                                          │
                                          connector ──► TallyPrime XML ────┤
                                                                          ▼
                                                      synced_to_tally / sync_failed
```

The classifier ladder is deliberately boring, because boring is auditable:

| Tier | Mechanism | What it costs | Confidence |
| --- | --- | --- | --- |
| 1 | Exact match against the client's approved mapping rules | Nothing, no model call | 0.98 |
| 2 | Hybrid RAG over that client's approved history and the statutory corpus | One embedding + rerank call | Reranker score |
| 3 | OpenAI-compatible LLM, constrained to the client's synced ledger list | One completion | Model-reported |
| 4 | Suspense Account, flagged for a human | Nothing | 0.20 |

Narration strings are PAN- and account-masked before they leave the process, at every
tier. A row that cannot be resolved confidently is never guessed into a ledger.

## Repository map

```text
apps/
  api/          Deterministic core — FastAPI, SQLAlchemy 2.0, Postgres
    src/modules/clients/     Client workspaces, synced Tally ledgers, Tier-1 mapping rules
    src/modules/ingestion/   SHA-256 document vault, Math Gate, CSV/JSON/PDF parsers
    src/modules/accounting/  Double-entry voucher builders, audit flags, HITL approval queue
    src/modules/reconcile/   GSTR-2B, GSTR-3B, BRS, Form 26Q/24Q, Challan 281, Form 3CD, AIS/ITR, Excel/PDF exports
    src/modules/connectors/  Tally bridge protocol (ledger sync, pending pull, ack)
    src/core/evidence.py     Canonical digests, frozen strict models, the Amount type
  ai/           Isolated AI runtime — FastAPI, pgvector, LiteLLM-compatible providers
    src/modules/rag/         7-stage hybrid retrieval: dense + BM25 + RRF + rerank + gate
    src/modules/agents/      3-tier voucher classifier
  connectors/   Outbound bridge runtime + `connector` CLI
    src/tally/               TallyPrime XML protocol and transport
  web/          Next.js App Router workbench UI + BFF proxy (`/api/core/*`, `/api/ai/*`)
    src/modules/workbench/   All Clients board, Data Intake, Ledger Queue, GST/TDS/3CD, Setup, Ordline AI
infra/
  docker-compose.yml         Postgres 16 + pgvector, Redis, `ai`, `api`, `web`, optional Ollama
docs/
  ARCHITECTURE.md            Architectural laws and module discipline
pages/                       Static Ordline landing page (`index.html`, `styles.css`, `app.js`)
Makefile                     `make up`, `make test`, `make lint`
```

`apps/api` stays lean on purpose: `langgraph`, rerankers, and LLM SDKs live only in
`apps/ai`, so the deterministic core boots in milliseconds and never pulls a model
dependency into a payroll or tax path.

## Interfaces

Everything is HTTP + Pydantic. There is no private path for the AI, no SDK-only
backdoor, and no batch import that skips validation.

### Core API — `http://127.0.0.1:8000`

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/clients` | Create a client workspace (PAN/GSTIN/TAN validated, GSTIN checksum) |
| `GET` | `/api/v1/clients` | List workspaces |
| `GET` | `/api/v1/clients/summary` | Multi-client board counts (documents, voucher states, ledgers, rules) |
| `PATCH` | `/api/v1/clients/{client_id}` | Update client name, Tally company, or GSTIN/PAN/TAN |
| `POST` | `/api/v1/clients/{client_id}/rules` | Add a Tier-1 mapping rule |
| `GET` | `/api/v1/clients/{client_id}/rules` | List mapping rules |
| `GET` | `/api/v1/clients/{client_id}/ledgers` | List synced Tally master ledgers |
| `POST` | `/api/v1/ingestion/bank-csv` | Ingest a bank CSV, run the Math Gate, dedupe by SHA-256 |
| `POST` | `/api/v1/ingestion/invoice-text` | Parse and verify a purchase invoice |
| `POST` | `/api/v1/ingestion/gstr2b-json` | Ingest a GSTR-2B export |
| `GET` | `/api/v1/ingestion/documents` | List ingested documents for a client |
| `POST` | `/api/v1/ingestion/extract-pdf` | Extract masked text from a PDF (10 MB cap, password supported) |
| `POST` | `/api/v1/accounting/vouchers/draft` | Create a balanced draft voucher from explicit lines |
| `POST` | `/api/v1/accounting/vouchers/purchase-from-invoice` | Draft from a verified invoice, with MSME/ITC audit flags |
| `POST` | `/api/v1/accounting/vouchers/draft-from-bank-row` | Draft from a bank row via the classifier ladder |
| `GET` | `/api/v1/accounting/vouchers` | List vouchers, filter by status |
| `POST` | `/api/v1/accounting/vouchers/approve` | Approve drafts → `queued_for_tally`, optionally learn a rule |
| `PATCH` | `/api/v1/accounting/vouchers/{voucher_id}` | Update draft voucher narration or ledger lines |
| `POST` | `/api/v1/accounting/vouchers/reject` | Mark draft vouchers as `rejected` |
| `POST` | `/api/v1/reconcile/gstr2b` | GSTR-2B vs purchase register (`workbook` exports `.xlsx`) |
| `POST` | `/api/v1/reconcile/gstr2b/from-client` | Stored-vault GSTR-2B recon (`from-client/workbook` exports `.xlsx`) |
| `POST` | `/api/v1/reconcile/gstr-3b` | Compute GSTR-3B liability & ITC summary |
| `POST` | `/api/v1/reconcile/brs` | Bank vs books reconciliation (`workbook` exports `.xlsx`) |
| `POST` | `/api/v1/reconcile/tds-26q` | Form 26Q liability preview (Sec 206AA shortfall checks) |
| `POST` | `/api/v1/reconcile/tds-24q` | Form 24Q salary TDS preview |
| `POST` | `/api/v1/reconcile/challan-281` | Compute Challan ITNS 281 summary (Sec 288B rounding) |
| `POST` | `/api/v1/reconcile/tax-audit` | Form 3CD flags (`40A(3)`, `43B(h)`, `CGST 17(5)`); `/from-client` runs over stored vouchers |
| `POST` | `/api/v1/reconcile/parse-ais-json` | Parse IT-Portal AIS JSON |
| `POST` | `/api/v1/reconcile/ais-form16` | Reconcile AIS vs Form 16 |
| `POST` | `/api/v1/reconcile/itr-draft` | Generate ITR-1 / ITR-4 JSON draft |
| `POST` | `/api/v1/reconcile/form16-pdf` | Generate Form 16 Part B PDF |
| `POST` | `/api/v1/connectors/tally/ledgers/sync` | Receive ledger masters from Tally bridge or UI import |
| `GET` | `/api/v1/connectors/tally/pending` | Pull `queued_for_tally` vouchers as one Tally XML envelope |
| `POST` | `/api/v1/connectors/tally/ack` | Acknowledge per-GUID push results |
| `GET` | `/health` | Liveness |

### AI service — `http://127.0.0.1:8001`

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/agents/classify-bank-row` | Run the Tier-1 → RAG → LLM ladder for one narration |
| `POST` | `/api/v1/rag/ingest` | Ingest pre-chunked knowledge with embeddings |
| `POST` | `/api/v1/rag/ingest/markdown` | Chunk and ingest a statutory document |
| `POST` | `/api/v1/rag/feedback/mapping` | Write an approved mapping into client memory |
| `POST` | `/api/v1/rag/search` | Hybrid search, scoped and pre-filtered by client |
| `POST` | `/api/v1/rag/ask` | Ordline AI Q&A grounded in retrieved client memory & statutory chunks |
| `GET` | `/health` | Liveness |

Retrieval is scoped before it ranks, not after: `client_id` and `scope` are filters in
the SQL, so one client's history cannot surface in another client's results.

## Quickstart

Requirements: Docker, Python 3.12, Node.js 20+ (for local workbench development), and — for the Tally bridge — TallyPrime with its XML server enabled on port 9000.

```bash
make up                       # Postgres 16 + pgvector on 5432, Redis on 6379
```

Run the backend, AI, and web workbench locally:

```bash
cd apps/api
python -m venv .venv
.venv/Scripts/activate         # Windows; use source .venv/bin/activate elsewhere
pip install -e ".[dev]"
alembic upgrade head
uvicorn src.main:app --port 8000 --reload
```

```bash
cd apps/ai
python -m venv .venv
.venv/Scripts/activate
pip install -e ".[dev]"
alembic upgrade head
uvicorn src.main:app --port 8001 --reload
```

```bash
cd apps/web
npm install
npm run dev                   # Ordline Workbench on http://127.0.0.1:3000
```

Both services read a local `.env`. With no keys set, the AI service still runs: the
lexical reranker and rule tiers work offline, and only Tier-3 classification needs a
model endpoint.

Fully local, no outbound calls — uncomment the Ollama profile and point `LLM_BASE_URL`
and `EMBEDDING_BASE_URL` at it:

```bash
make up-local-ai              # adds ollama on 127.0.0.1:11434
```

## A first run, end to end

```bash
# 1. A client workspace
curl -s localhost:8000/api/v1/clients -H 'content-type: application/json' -d '{
  "name": "Sharma Traders",
  "tally_company_name": "Sharma Traders FY26",
  "gstin": "27AAPFU0939F1ZV",
  "pan": "AAPFU0939F",
  "tan": "MUMA12345B"
}'

# 2. A bank statement — every row is checked against the running balance
curl -s localhost:8000/api/v1/ingestion/bank-csv -H 'content-type: application/json' -d '{
  "client_id": 1,
  "filename": "hdfc-oct.csv",
  "opening_balance": "125000.00",
  "csv_text": "tx_date,narration,reference,debit,credit,balance\n2025-10-01,NEFT DR SUPPLIER PVT LTD,REF1,45000.00,0.00,80000.00\n"
}'

# 3. Draft a voucher from one verified row (add "fallback_ledger" if you want a custom suspense account)
curl -s localhost:8000/api/v1/accounting/vouchers/draft-from-bank-row \
  -H 'content-type: application/json' -d '{
  "client_id": 1,
  "bank_ledger": "HDFC Current A/c",
  "row": {
    "row_no": 1,
    "txn_date": "2025-10-01",
    "narration": "NEFT DR SUPPLIER PVT LTD",
    "reference": "REF1",
    "debit": "45000.00",
    "credit": "0.00",
    "balance": "80000.00"
  }
}'

# 4. Review the queue, then approve — this is the only way a voucher moves forward
curl -s "localhost:8000/api/v1/accounting/vouchers?client_id=1&status=draft"
curl -s localhost:8000/api/v1/accounting/vouchers/approve -H 'content-type: application/json' \
  -d '{"client_id": 1, "voucher_ids": [1], "learn_token": "SUPPLIER PVT LTD", "learned_counterparty_ledger": "Supplier - PVT Ltd"}'
```

Reconciliation and Form 26Q are pure functions over submitted records, so they can be
tested with a single request:

```bash
curl -s localhost:8000/api/v1/reconcile/tds-26q -H 'content-type: application/json' -d '{
  "financial_year": "2025-26",
  "quarter": "Q2",
  "deductor_tan": "MUMA12345B",
  "payments": [
    {"vendor_name": "Rao Consulting", "vendor_pan": "AAAPR1234C", "section": "194J_PROF", "gross_amount": "200000.00", "tds_already_deducted": "0.00"}
  ]
}'
```

## The Tally bridge

TallyPrime runs on a Windows machine inside the client's office. It is never exposed to
the internet. The connector runs next to it, pulls approved vouchers as XML, imports
them, and reports back per GUID.

```bash
cd apps/connectors
pip install -e ".[dev]"

connector doctor                                        # reachability of Tally + API
connector sync-ledgers --client-id 1                    # push ledger masters up
connector flush-pending --client-id 1 --limit 100       # push one batch of approved vouchers
connector run-once --client-id 1                        # ledgers + vouchers
connector watch --client-id 1 --interval 15             # daemon loop
```

A batch that Tally rejects is not retried blindly: the GUIDs are marked `sync_failed`
with the vendor error preserved, so the draft returns to a human.

## Configuration

Core API (`apps/api/.env`):

| Variable | Default |
| --- | --- |
| `DATABASE_URL` | `postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/app` |
| `REDIS_URL` | `redis://127.0.0.1:6379/0` |
| `AI_SERVICE_URL` | `http://127.0.0.1:8001` |
| `ENVIRONMENT` | `development` |

AI service (`apps/ai/.env`):

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | same as above | Must have the `vector` extension |
| `EMBEDDING_BASE_URL` | `https://api.openai.com/v1` | Any OpenAI-compatible endpoint, including Ollama |
| `EMBEDDING_MODEL` / `EMBEDDING_DIM` | `text-embedding-3-small` / `1536` | Dimension is fixed by the migration |
| `RERANKER_PROVIDER` | `lexical` | `cohere_compat` for Cohere/Jina/vLLM |
| `LLM_BASE_URL` / `LLM_MODEL` | `https://api.openai.com/v1` / `gpt-4o-mini` | Used only for Tier-3 |
| `RAG_MIN_CONFIDENCE` | `0.35` | Below this, retrieval routes to a human instead of answering |

Connector (`apps/connectors/.env`):

| Variable | Default |
| --- | --- |
| `API_URL` | `http://127.0.0.1:8000` |
| `API_TOKEN` | empty |
| `TALLY_XML_URL` | `http://127.0.0.1:9000` |
| `TALLY_COMPANY_NAME` | empty (required) |
| `CLIENT_ID` | `1` |
| `POLL_INTERVAL_SECONDS` / `BATCH_LIMIT` | `15.0` / `100` |

## Development

```bash
make test          # api, ai, connectors
make test-api
make test-ai
make test-connectors
make lint          # ruff across all three apps
```

`apps/ai/tests/evals/` holds a golden retrieval evaluation; retrieval quality is
measured, not eyeballed. `pyproject.toml` in each app pins Python 3.12, ruff at
line-length 100, and strict typing via pyright.

## Deployment

Two supported shapes, same code:

- **Self-hosted / on-device.** One machine runs Postgres, Redis, `api`, `ai`, and `web`. With
  the `local-ai` profile, embeddings and completions run through Ollama, so no client
  data leaves the premises. The Tally bridge talks to `localhost:9000`.
- **Cloud.** `api`, `ai`, `web`, and Postgres run in your account; each client's office runs
  only the outbound connector. Nothing inbound is required into a client network.

## Data handling

- Uploaded documents are stored by SHA-256 with masked text only: PAN, GSTIN, and
  account numbers are masked at the parser boundary, before persistence.
- Verified payloads carry a canonical SHA-256 `basis_digest` over a normalised
  structure, so a reconciliation can be re-proved later from the same inputs.
- Re-uploading an identical file deduplicates to the existing document instead of
  creating a second one.
- Retrieval is filtered by `client_id` and `scope` inside the query, not in application
  code after ranking.
- There is no authentication layer in the services themselves. Bind them to localhost
  or put them behind your own gateway and identity provider; do not expose port 8000
  or 8001 directly to a network.

## License

All rights reserved.
