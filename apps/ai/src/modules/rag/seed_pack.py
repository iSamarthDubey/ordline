"""Idempotent CLI to register, verify, and sync a statutory Knowledge Pack into RAG."""

import argparse
import asyncio
from datetime import UTC, date, datetime
from pathlib import Path

from sqlalchemy import text

from src.core.config import get_settings
from src.core.db import SessionLocal
from src.modules.rag.packs import load_pack_chunks, sync_pack_to_db
from src.modules.rag.providers import build_rag_providers
from src.modules.rag.service import HybridRagService, PackSyncSummary


async def seed_knowledge_pack(
    *,
    pack_id: str = "india-statutory",
    effective_from: date = date(2025, 4, 1),
    verified_by: str = "ca-reviewer",
    verification_notes: str = "Bootstrapped verified statutory pack for Ordline Compliance RAG.",
) -> PackSyncSummary:
    """Ensure source/version rows exist and sync all SKILL.md chunks into pgvector."""
    candidates = [
        Path.cwd() / "knowledge-packs",
        Path(__file__).resolve().parents[4] / "knowledge-packs",
    ]
    pack_root = next((p for p in candidates if p.is_dir()), None)
    if pack_root is None:
        raise FileNotFoundError("Could not locate knowledge-packs directory.")
    pack_dir = (pack_root / pack_id).resolve()
    if pack_dir.parent != pack_root.resolve() or not pack_dir.is_dir():
        raise FileNotFoundError(f"Knowledge pack '{pack_id}' not found under {pack_root}.")

    # Validate manifest & SHA-256 integrity before touching DB rows.
    manifest, _chunks = load_pack_chunks(pack_dir)
    source_title = f"Ordline Knowledge Pack: {manifest.pack_id}"
    version_label = manifest.version

    settings = get_settings()
    embedder, reranker = build_rag_providers(settings)

    async with SessionLocal() as db:
        source_id = await db.scalar(
            text(
                """
                SELECT id FROM knowledge_sources
                WHERE title = :title AND jurisdiction = 'central'
                """
            ),
            {"title": source_title},
        )
        if source_id is None:
            source_id = await db.scalar(
                text(
                    """
                    INSERT INTO knowledge_sources (
                        title, category, jurisdiction, issuing_authority, description
                    )
                    VALUES (
                        :title, 'regulatory_publication', 'central',
                        'CBIC / CBDT / ICAI (Curated Pack)',
                        'Curated India statutory compliance knowledge pack for Ordline RAG.'
                    )
                    RETURNING id
                    """
                ),
                {"title": source_title},
            )

        version_row = (
            await db.execute(
                text(
                    """
                    SELECT id, status FROM knowledge_document_versions
                    WHERE source_id = :source_id AND version_label = :version_label
                    """
                ),
                {"source_id": source_id, "version_label": version_label},
            )
        ).mappings().first()

        now = datetime.now(UTC)
        if version_row is None:
            version_id = int(
                await db.scalar(
                    text(
                        """
                        INSERT INTO knowledge_document_versions (
                            source_id, version_label, publication_date, effective_from,
                            official_url, status, extraction_status,
                            verified_by, verified_at, verification_notes
                        )
                        VALUES (
                            :source_id, :version_label, :effective_from, :effective_from,
                            'https://www.incometax.gov.in/', 'verified', 'succeeded',
                            :verified_by, :verified_at, :verification_notes
                        )
                        RETURNING id
                        """
                    ),
                    {
                        "source_id": source_id,
                        "version_label": version_label,
                        "effective_from": effective_from,
                        "verified_by": verified_by,
                        "verified_at": now,
                        "verification_notes": verification_notes,
                    },
                )
            )
        else:
            version_id = int(version_row["id"])
            if version_row["status"] == "pending":
                await db.execute(
                    text(
                        """
                        UPDATE knowledge_document_versions
                        SET status = 'verified',
                            effective_from = COALESCE(effective_from, :effective_from),
                            publication_date = COALESCE(publication_date, :effective_from),
                            verified_by = :verified_by,
                            verified_at = :verified_at,
                            verification_notes = :verification_notes
                        WHERE id = :version_id
                        """
                    ),
                    {
                        "version_id": version_id,
                        "effective_from": effective_from,
                        "verified_by": verified_by,
                        "verified_at": now,
                        "verification_notes": verification_notes,
                    },
                )
        await db.commit()

        service = HybridRagService(
            db,
            embedder,
            reranker,
            min_confidence=settings.RAG_MIN_CONFIDENCE,
            rerank_top_n=settings.RERANKER_TOP_N,
        )
        summary = await sync_pack_to_db(service, pack_dir=pack_dir)
        # Link synced chunks to this verified version in metadata_json.
        await db.execute(
            text(
                "UPDATE rag_knowledge_chunks "
                "SET metadata_json = COALESCE(metadata_json, '{}'::jsonb) "
                "|| jsonb_build_object('knowledge_document_version_id', :version_id) "
                "WHERE pack_version = :version_label"
            ),
            {"version_id": version_id, "version_label": version_label},
        )

        await db.execute(
            text(
                """
                UPDATE knowledge_document_versions
                SET status = 'ingested'
                WHERE id = :version_id AND status = 'verified'
                """
            ),
            {"version_id": version_id},
        )
        await db.commit()
        return summary


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Sync a verified statutory Knowledge Pack into Hybrid RAG."
    )
    parser.add_argument("--pack-id", default="india-statutory")
    parser.add_argument("--effective-from", default="2025-04-01")
    parser.add_argument("--verified-by", default="ca-reviewer")
    args = parser.parse_args()

    summary = asyncio.run(
        seed_knowledge_pack(
            pack_id=args.pack_id,
            effective_from=date.fromisoformat(args.effective_from),
            verified_by=args.verified_by,
        )
    )
    print(
        f"Synced pack={summary.pack_id} version={summary.version} "
        f"files={summary.skill_files} upserted={summary.upserted} deactivated={summary.deactivated}"
    )


if __name__ == "__main__":
    main()
