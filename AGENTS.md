# Working on Ordline

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks, and PR expectations and [the architecture](docs/ARCHITECTURE.md) for service boundaries. Follow any closer `AGENTS.md` for the files you touch. These instructions apply to every contributor and coding agent working from this checkout.

- `apps/api` owns accounting math, validations, persisted review state, and posting decisions. Keep monetary calculations in deterministic code using `Decimal`. AI suggestions require review before they affect accounting records.
- `apps/ai` owns extraction assistance, retrieval, and classification. Preserve evidence references and allow uncertain suggestions to go to human review. Keep private client data scoped throughout retrieval and generation.
- `apps/connectors` owns ERP transport. Keep retries, ambiguous outcomes, and ERP acknowledgements explicit when changing posting.
- `apps/web` owns the workbench and proxy. Use the shared design system and regenerate API types from the owning service when a contract changes.
- Use fabricated or sanitized examples in tests and reports. Keep secrets and client records out of Git, logs, and issues.
- Make focused changes. Run the affected checks from the contributor guide and report anything you could not verify.
