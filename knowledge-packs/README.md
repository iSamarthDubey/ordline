# Ordline Knowledge Packs (`knowledge-packs/`)

Versioned, source-cited statutory knowledge packs for Ordline's Hybrid RAG (`statutory_law` scope).

## Structure
- `india-statutory/` — Indian GST, TDS, Income Tax, and Tax Audit (Form 3CD) rules.
  - `manifest.json` — Pack metadata, release channel (`stable` / `beta`), `embedding_model`, `embedding_dim`, and changelog.
  - `gst/`, `tds/`, `income-tax/` — Section-structured Markdown documents with YAML frontmatter (`act`, `section`, `effective_from`, `supersedes`).

## Distribution Principle
- CI builds pre-embedded `.pack` bundles + `manifest.json` + `.sha256` per release tag.
- End users (both Cloud SaaS and self-hosted/desktop) import pre-computed vectors directly without re-embedding statutory docs locally.
