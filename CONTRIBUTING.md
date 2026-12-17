# Contributing to Ordline

Thank you for contributing to Ordline! Please review our licensing, branching, and verification guidelines before opening a pull request.

## Licensing Boundary

- **Core (`apps/`, `knowledge-packs/`, `infra/`):** Licensed under **AGPL-3.0** (`LICENSE`).
- **Enterprise Edition (`**/ee/`):** Governed by **`LICENSE-EE`**. Core modules must never import `ee/` modules directly.

## Branching & Pull Requests

- Target **`dev`** for feature and bugfix pull requests (`main` tracks release-ready builds).
- Keep commits atomic and follow the repository convention:
  - `[<scope>] <type>: <imperative description>`
  - Examples: `[rag] feat: ...`, `[api] fix: ...`, `[knowledge-packs] feat: ...`, `[ci] chore: ...`

## Local Verification

Run checks before opening a PR:

```bash
make test
make lint

cd apps/web
npm run lint
npm run design:check
npm run typecheck
```

## Knowledge Pack Contributions

- Statutory rules live under `knowledge-packs/<pack_id>/<domain>/<topic>/SKILL.md`.
- Every `SKILL.md` must include YAML frontmatter (`act`, `section`, `effective_from`, `source`) citing primary official sources (`cbic-gst.gov.in`, `incometax.gov.in`, `indiacode.nic.in`, `icai.org`).
