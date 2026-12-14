<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/ordline-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/ordline-light.svg" />
    <img src="assets/ordline-dark.svg" alt="ORDLINE" width="100%" />
  </picture>
</p>

<p align="center"><strong>Applied AI for Compliance Teams.</strong></p>

Ordline automates month-end bookkeeping, reconciliation, and statutory compliance inside your existing systems.

Documents are ingested, verified in code, classified into review-ready entries, and held for human approval before posting.

## Capabilities

1. **Ingestion & verification:** Parse bank statements (CSV, password PDF), purchase invoices, and GST portal exports with arithmetic checks and SHA-256 deduplication.
2. **Classification:** Resolve transactions across exact rules, client memory RAG, and constrained LLM fallback, routing uncertain entries to human review.
3. **Compliance & reconciliation:** Run GSTR-2B vs books, GSTR-3B summaries, bank reconciliation, TDS (26Q, 24Q, Challan 281), Form 3CD, and AIS/Form 16 checks.
4. **ERP sync:** Push approved entries to connected accounting systems through outbound bridges (TallyPrime XML included).

## Architecture

| Path | Role |
| --- | --- |
| `apps/api` | Core API, verification gates, accounting ledger, compliance engines |
| `apps/ai` | Hybrid RAG pipeline, document Q&A, and voucher classifier |
| `apps/connectors` | Outbound accounting bridge CLI (`connector`) |
| `apps/web` | Compliance workbench UI and BFF proxy |
| `infra` | Docker Compose stack (Postgres with pgvector, Redis, optional Ollama) |
| `docs` | Technical architecture ([ARCHITECTURE.md](docs/ARCHITECTURE.md)) |

## Quickstart

Requires Docker.

```bash
git clone https://github.com/iSamarthDubey/ordline.git
cd ordline
docker compose -f infra/docker-compose.yml up -d --build
```

- Workbench: `http://127.0.0.1:3000`
- Core API docs: `http://127.0.0.1:8000/docs`
- AI Service docs: `http://127.0.0.1:8001/docs`

For local models with Ollama:

```bash
docker compose -f infra/docker-compose.yml --profile local-ai up -d --build
```

## Development

Requires Python 3.12 and Node.js 20+ for running local checks outside Docker.

```bash
make test          # pytest across api, ai, and connectors
make lint          # ruff across api, ai, and connectors

cd apps/web
npm run typecheck
npm run lint
```

## License

Licensed under the [GNU Affero General Public License v3.0](LICENSE).
