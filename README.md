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

To start the optional Ollama service, run the following. Configure the AI endpoints separately using the environment settings in Compose.

```bash
docker compose -f infra/docker-compose.yml --profile local-ai up -d --build
```

## Contributing

The [contributor guide](CONTRIBUTING.md) covers local setup, verification, and pull requests. Coding agents start with [AGENTS.md](AGENTS.md). For vulnerabilities, see [Security reporting](SECURITY.md).

Try the [GSTR-2B reconciliation demo](demo/gst-reconciliation/README.md) with a fictional purchase register, portal-shaped JSON, a supplier invoice, and an expected review workpaper.

## Deployment direction

The current Compose stack is for local development and evaluation. The planned self-hosted product targets one operator on one device. Cloud Managed SaaS will support teams and requires authenticated tenant access, named reviewers, and operational controls before accepting real client data. Both use the same core accounting and review workflows.

## License

Licensed under the [GNU Affero General Public License v3.0](LICENSE).
