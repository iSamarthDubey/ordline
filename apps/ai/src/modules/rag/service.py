"""Hybrid RAG ingestion, Postgres pgvector + tsvector retrieval, and feedback loop."""

import logging
from collections.abc import Sequence
from pathlib import Path

import httpx
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.rag.chunker import build_client_mapping_chunk
from src.modules.rag.engine import (
    apply_confidence_gate,
    build_contextual_text,
    compute_chunk_digest,
    derive_scope_key,
    normalize_bank_query,
    reciprocal_rank_fusion,
)
from src.modules.rag.models import RagKnowledgeChunk
from src.modules.rag.packs import load_knowledge_pack
from src.modules.rag.protocols import (
    EmbeddingProvider,
    RagCandidate,
    RagChunkInput,
    RagScope,
    RagSearchResult,
    Reranker,
)
from src.modules.rag.providers import ProviderError

logger = logging.getLogger(__name__)


class RagIngestSummary(BaseModel):
    """Summary returned after idempotent batch ingestion."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    submitted: int = Field(ge=0)
    unique_processed: int = Field(ge=0)
    scope_keys: tuple[str, ...]


class PackSyncSummary(BaseModel):
    """Summary returned after idempotent Knowledge Pack sync + soft-deprecation."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    pack_id: str
    version: str
    skill_files: int = Field(ge=1)
    upserted: int = Field(ge=0)
    deactivated: int = Field(ge=0)


class HybridRagService:
    """Orchestrates the 7-stage Hybrid RAG pipeline over PostgreSQL + pgvector."""

    def __init__(
        self,
        db: AsyncSession,
        embedder: EmbeddingProvider,
        reranker: Reranker,
        *,
        min_confidence: float = 0.35,
    ) -> None:
        self.db = db
        self.embedder = embedder
        self.reranker = reranker
        self.min_confidence = min_confidence

    async def ingest(self, chunks: Sequence[RagChunkInput]) -> RagIngestSummary:
        """Contextualize, deduplicate, embed, and atomically upsert chunks."""
        if not chunks:
            return RagIngestSummary(submitted=0, unique_processed=0, scope_keys=())

        deduped: dict[tuple[str, str], tuple[RagChunkInput, str, str, str]] = {}
        for chunk in chunks:
            scope_key = derive_scope_key(chunk.scope, chunk.client_id)
            contextualized = build_contextual_text(chunk.context_header, chunk.content)
            digest = compute_chunk_digest(scope_key, contextualized)
            deduped[(scope_key, digest)] = (chunk, scope_key, digest, contextualized)

        records = list(deduped.values())
        vectors = await self.embedder.embed_documents([row[3] for row in records])

        rows_to_upsert = [
            {
                "scope": chunk.scope,
                "client_id": chunk.client_id,
                "scope_key": scope_key,
                "content_sha256": digest,
                "source_name": chunk.source_name,
                "context_header": chunk.context_header,
                "content": chunk.content,
                "contextualized_text": contextualized,
                "embedding": vector,
                "search_tsv": func.to_tsvector("english", contextualized),
                "metadata_json": dict(chunk.metadata),
                "is_active": True,
            }
            for (chunk, scope_key, digest, contextualized), vector in zip(
                records, vectors, strict=True
            )
        ]

        stmt = insert(RagKnowledgeChunk).values(rows_to_upsert)
        upsert_stmt = stmt.on_conflict_do_update(
            constraint="uq_rag_scope_content_hash",
            set_={
                "source_name": stmt.excluded.source_name,
                "context_header": stmt.excluded.context_header,
                "content": stmt.excluded.content,
                "contextualized_text": stmt.excluded.contextualized_text,
                "embedding": stmt.excluded.embedding,
                "search_tsv": stmt.excluded.search_tsv,
                "metadata_json": stmt.excluded.metadata_json,
                "is_active": True,
            },
        )
        await self.db.execute(upsert_stmt)
        await self.db.commit()

        return RagIngestSummary(
            submitted=len(chunks),
            unique_processed=len(records),
            scope_keys=tuple(sorted({row[1] for row in records})),
        )

    async def record_client_mapping_feedback(
        self,
        *,
        client_id: int,
        vendor_name: str,
        narration_pattern: str,
        tally_ledger: str,
        gst_treatment: str,
        tds_section: str = "None",
        notes: str | None = None,
    ) -> RagIngestSummary:
        """Upsert a human-approved Tally voucher mapping into Client Episodic Memory."""
        card = build_client_mapping_chunk(
            client_id=client_id,
            vendor_name=vendor_name,
            narration_pattern=narration_pattern,
            tally_ledger=tally_ledger,
            gst_treatment=gst_treatment,
            tds_section=tds_section,
            notes=notes,
        )
        return await self.ingest([card])

    async def sync_knowledge_pack(self, pack_dir: Path) -> PackSyncSummary:
        """Upsert all chunks of a Knowledge Pack and soft-deprecate removed ones."""
        loaded = load_knowledge_pack(pack_dir)
        summary = await self.ingest(loaded.chunks)
        deactivate_stmt = (
            update(RagKnowledgeChunk)
            .where(
                RagKnowledgeChunk.scope == "statutory_law",
                RagKnowledgeChunk.client_id.is_(None),
                RagKnowledgeChunk.is_active.is_(True),
                RagKnowledgeChunk.metadata_json["pack_id"].astext == loaded.manifest.pack_id,
                RagKnowledgeChunk.content_sha256.notin_(loaded.active_digests),
            )
            .values(is_active=False)
        )
        result = await self.db.execute(deactivate_stmt)
        await self.db.commit()
        deactivated = int(getattr(result, "rowcount", 0) or 0)
        return PackSyncSummary(
            pack_id=loaded.manifest.pack_id,
            version=loaded.manifest.version,
            skill_files=loaded.skill_files_count,
            upserted=summary.unique_processed,
            deactivated=deactivated,
        )

    def _build_scope_filter(self, scopes: Sequence[RagScope], client_id: int | None):
        if not scopes:
            raise ValueError("At least one RAG scope must be requested.")
        clauses = []
        for scope in set(scopes):
            if scope == "statutory_law":
                clauses.append(
                    and_(
                        RagKnowledgeChunk.scope == "statutory_law",
                        RagKnowledgeChunk.client_id.is_(None),
                    )
                )
            elif scope == "client_memory":
                if client_id is None or client_id <= 0:
                    raise ValueError("client_id > 0 is required when searching client_memory.")
                clauses.append(
                    and_(
                        RagKnowledgeChunk.scope == "client_memory",
                        RagKnowledgeChunk.client_id == client_id,
                    )
                )
        return and_(RagKnowledgeChunk.is_active.is_(True), or_(*clauses))

    async def search(
        self,
        query: str,
        *,
        client_id: int | None = None,
        scopes: Sequence[RagScope] = ("client_memory", "statutory_law"),
        top_k: int = 5,
        candidate_pool: int = 25,
    ) -> RagSearchResult:
        """Execute strict pre-filtered Hybrid Search -> RRF -> Cross-Encoder Rerank -> Gate."""
        raw_query = query.strip()
        if not raw_query:
            raise ValueError("Search query must not be empty.")

        scope_filter = self._build_scope_filter(scopes, client_id)
        normalized_query = normalize_bank_query(raw_query)

        vector_ids: list[int] = []
        try:
            query_vector = await self.embedder.embed_query(normalized_query)
            vector_stmt = (
                select(RagKnowledgeChunk.id)
                .where(scope_filter)
                .order_by(RagKnowledgeChunk.embedding.cosine_distance(query_vector))
                .limit(candidate_pool)
            )
            vector_ids = list((await self.db.scalars(vector_stmt)).all())
        except (ProviderError, httpx.HTTPError) as exc:
            logger.warning(
                "Dense embedding skipped (%s); falling back to BM25.", type(exc).__name__
            )

        ts_query = func.websearch_to_tsquery("english", raw_query)
        keyword_rank = func.ts_rank_cd(RagKnowledgeChunk.search_tsv, ts_query)
        keyword_stmt = (
            select(RagKnowledgeChunk.id)
            .where(scope_filter, RagKnowledgeChunk.search_tsv.op("@@")(ts_query))
            .order_by(keyword_rank.desc())
            .limit(candidate_pool)
        )
        keyword_ids = list((await self.db.scalars(keyword_stmt)).all())

        fused = reciprocal_rank_fusion(vector_ids, keyword_ids, limit=20)
        if not fused:
            return apply_confidence_gate(
                (), normalized_query=normalized_query, min_score=self.min_confidence, top_k=top_k
            )

        rrf_scores = dict(fused)
        ordered_ids = [chunk_id for chunk_id, _ in fused]
        rows = (
            await self.db.scalars(
                select(RagKnowledgeChunk).where(
                    scope_filter, RagKnowledgeChunk.id.in_(ordered_ids)
                )
            )
        ).all()
        by_id = {row.id: row for row in rows}
        ordered_rows = [by_id[chunk_id] for chunk_id in ordered_ids if chunk_id in by_id]

        rerank_scores = await self.reranker.score(
            normalized_query, [row.contextualized_text for row in ordered_rows]
        )
        candidates = [
            RagCandidate(
                chunk_id=row.id,
                scope=row.scope,  # type: ignore[arg-type]
                source_name=row.source_name,
                content=row.content,
                rrf_score=round(rrf_scores[row.id], 6),
                rerank_score=score,
                metadata=dict(row.metadata_json),
            )
            for row, score in zip(ordered_rows, rerank_scores, strict=True)
        ]
        return apply_confidence_gate(
            candidates,
            normalized_query=normalized_query,
            min_score=self.min_confidence,
            top_k=top_k,
        )
