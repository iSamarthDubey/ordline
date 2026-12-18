# Ordline RAG and shared-knowledge handoff

## What this package contains

This package combines the uploaded Git-connected Ordline snapshot with the consolidated RAG/Knowledge implementation. It deliberately excludes `.git`, local stash objects, macOS metadata, Python caches, and pytest caches so it can be overlaid onto the existing Git repository without replacing its Git history.

The three zero-byte files found in the uploaded snapshot were restored from the consolidated implementation:

- `apps/ai/Dockerfile`
- `apps/api/Dockerfile`
- `apps/ai/src/modules/rag/service.py`

The consolidated implementation also contributes the API extraction-artifact migration, text-extraction tests, and this handoff document.

## Implemented

- Shared knowledge source and document-version registry.
- Upload validation for extension, MIME allowlist, file signature, archive structure, traversal paths, duplicate ZIP members, encrypted members, decompressed size, member size, and compression ratio.
- SHA-256 content-addressed upload storage with unique temporary files and atomic replacement.
- Upload allowlist aligned with implemented extractors; legacy `.doc`, `.xls`, `.ppt`, and image uploads are not advertised as supported.
- Extraction for PDF, DOCX, XLSX, PPTX, ODT, TXT, Markdown, CSV, HTML, JSON, XML, and RTF.
- PDF page numbering, DOCX paragraph/table ordering, and ODT top-level paragraph/table ordering preserved by extractors.
- Resource limits for supported document extraction paths; HTML script/style content excluded and JSON/XML syntax parsed.
- Extracted text stored separately from the original upload with its own SHA-256 and storage key.
- Separate upload, extract, and verified-ingest API operations. Ingestion refuses pending, rejected, and superseded versions.
- Statutory RAG chunks require a knowledge-document-version ID; client-memory chunks cannot carry one.
- Version-linked statutory retrieval with effective-date filtering and provenance metadata.
- Knowledge Pack loader validates manifest structure, content hash, declared domains, embedding metadata, and supplied knowledge-document-version ID.
- Docker builds use the repository root context so the AI image can include `knowledge-packs`; service dependencies install from their respective project files.
- API and AI maintain separate Alembic histories.

## Legal-content warning

The 10 India statutory `SKILL.md` files are research/implementation drafts, not a verified legal corpus. Their source fields currently point to broad authority homepages in several cases, not exact instrument URLs or paragraph-level evidence. The pack hash proves integrity only. It does not prove legal accuracy, currentness, completeness, or official status. Every rate, threshold, exception, form, citation, and effective date must be checked against the applicable official Act, Rules, notification, circular, or judgment and approved by a qualified reviewer before production use.

## Remaining blockers before production

1. **Authentication and reviewer authorization:** the API does not currently establish authenticated reviewer identity or firm roles. There is no secure verification/rejection endpoint or immutable reviewer audit trail. The verified-ingest endpoint is gated by database status, but no authorized in-app review workflow currently sets that status. Do not expose knowledge ingestion publicly until authentication, authorization, reviewer evidence, and audit events are implemented.
2. **Legal lifecycle:** approved-domain validation, exact source references, reviewer identity, verification evidence, amendment/supersession workflow, and immutable audit events remain outstanding.
3. **OCR and malware scanning:** scanned PDFs/images are not OCR processed; format/archive validation is not antivirus scanning or sandboxing.
4. **End-to-end validation:** run Docker/PostgreSQL integration tests and the full RAG service/pack tests in the developer environment. The preparation environment lacks `asyncpg`, `pgvector`, and Docker.
5. **Compliance engine verification:** GST, TDS, Income Tax, and tax-audit modules need end-to-end domain tests, effective-date fixtures, boundary cases, and CA sign-off. The presence of reconciliation modules and Knowledge Pack drafts does not mean full compliance automation is complete.

## Validation performed on this package

- Python compilation of API/AI source and test trees: passed.
- Knowledge extraction, file validation, and storage tests: **54 passed**.
- RAG chunker, engine, and provider tests: **15 passed**.
- API route tests could not be collected because `asyncpg` is unavailable in the preparation environment.
- RAG pack/service tests could not be collected because `pgvector` is unavailable in the preparation environment.
- Docker build and database migration execution were not run here.

## Apply to the existing Git repository

Extract the package over the existing repository root, not into a new Git repository. The archive contains no `.git` directory, so the existing Git history and `stash@{0}` remain intact. Review `git status` and run the Docker/test commands before committing. Do not delete Docker volumes.
