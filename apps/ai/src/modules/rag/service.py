"""Hybrid RAG ingestion, Postgres pgvector + tsvector retrieval, and feedback loop."""

import logging
from collections.abc import Sequence
from pathlib import Path

import httpx
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import and_, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.pii import mask_sensitive_identifiers
from src.modules.rag.chunker import build_client_mapping_chunk
from src.modules.rag.engine import (
    apply_confidence_gate,
    build_contextual_text,
    compute_chunk_digest,
    derive_scope_key,
    extract_tax_code_tokens,
    normalize_bank_query,
    reciprocal_rank_fusion,
)
from src.modules.rag.models import RagKnowledgeChunk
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
    deactivated: int = Field(default=0, ge=0)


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
        rerank_top_n: int = 15,
    ) -> None:
        self.db = db
        self.embedder = embedder
        self.reranker = reranker
        self.min_confidence = min_confidence
        self.rerank_top_n = rerank_top_n

    async def ingest(
        self,
        chunks: Sequence[RagChunkInput],
        *,
        pack_version: str | None = None,
        precomputed_vectors: Sequence[list[float]] | None = None,
    ) -> RagIngestSummary:
        """Contextualize, deduplicate, embed (unless precomputed), and atomically upsert chunks."""
        if not chunks:
            return RagIngestSummary(submitted=0, unique_processed=0, scope_keys=())
        if precomputed_vectors is not None and len(precomputed_vectors) != len(chunks):
            raise ValueError("precomputed_vectors length must match chunks length.")

        deduped: dict[
            tuple[str, str], tuple[RagChunkInput, str, str, str, list[float] | None]
        ] = {}
        for idx, chunk in enumerate(chunks):
            scope_key = derive_scope_key(chunk.scope, chunk.client_id)
            contextualized = build_contextual_text(chunk.context_header, chunk.content)
            digest = compute_chunk_digest(scope_key, contextualized)
            vec = list(precomputed_vectors[idx]) if precomputed_vectors is not None else None
            deduped[(scope_key, digest)] = (chunk, scope_key, digest, contextualized, vec)

        records = list(deduped.values())
        if precomputed_vectors is None:
            vectors = await self.embedder.embed_documents([row[3] for row in records])
        else:
            vectors = [row[4] for row in records]  # type: ignore[misc]

        model_name = str(getattr(self.embedder, "model_name", "unknown"))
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
                "embedding_model": model_name,
                "pack_version": pack_version,
                "search_tsv": func.to_tsvector("english", contextualized).op("||")(
                    func.to_tsvector("simple", extract_tax_code_tokens(contextualized))
                ),
                "metadata_json": dict(chunk.metadata),
                "is_active": True,
            }
            for (chunk, scope_key, digest, contextualized, _), vector in zip(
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
                "embedding_model": stmt.excluded.embedding_model,
                "pack_version": stmt.excluded.pack_version,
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
        # Mask PII before storing/embedding client memory.
        safe_vendor = mask_sensitive_identifiers(vendor_name)
        safe_narration = mask_sensitive_identifiers(narration_pattern)
        safe_notes = mask_sensitive_identifiers(notes) if notes else None
        card = build_client_mapping_chunk(
            client_id=client_id,
            vendor_name=safe_vendor,
            narration_pattern=safe_narration,
            tally_ledger=tally_ledger,
            gst_treatment=gst_treatment,
            tds_section=tds_section,
            notes=safe_notes,
        )
        return await self.ingest([card])

    async def sync_knowledge_pack(self, pack_dir: Path) -> PackSyncSummary:
        """Upsert all chunks of a Knowledge Pack and soft-deprecate removed ones."""
        from src.modules.rag.packs import KnowledgePackManifest, sync_pack_to_db

        manifest = KnowledgePackManifest.model_validate_json(
            (pack_dir / "manifest.json").read_text(encoding="utf-8")
        )
        summary = await sync_pack_to_db(self, pack_dir=pack_dir)
        skill_files = len(list(pack_dir.rglob("SKILL.md")))
        return PackSyncSummary(
            pack_id=manifest.pack_id,
            version=manifest.version,
            skill_files=skill_files,
            upserted=summary.unique_processed,
            deactivated=summary.deactivated,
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
        masked_query = mask_sensitive_identifiers(raw_query)
        normalized_query = normalize_bank_query(masked_query)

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

        tax_tokens = extract_tax_code_tokens(raw_query)
        ts_query = func.websearch_to_tsquery("english", raw_query)
        if tax_tokens:
            ts_query = ts_query.op("||")(func.plainto_tsquery("simple", tax_tokens))
        keyword_rank = func.ts_rank_cd(RagKnowledgeChunk.search_tsv, ts_query)
        keyword_stmt = (
            select(RagKnowledgeChunk.id)
            .where(scope_filter, RagKnowledgeChunk.search_tsv.op("@@")(ts_query))
            .order_by(keyword_rank.desc())
            .limit(candidate_pool)
        )
        keyword_ids = list((await self.db.scalars(keyword_stmt)).all())

        fused = reciprocal_rank_fusion(
            vector_ids, keyword_ids, limit=max(top_k, candidate_pool)
        )
        if not fused:
            return apply_confidence_gate(
                (), normalized_query=normalized_query, min_score=self.min_confidence, top_k=top_k
            )

        rrf_scores = dict(fused)
        ordered_ids = [chunk_id for chunk_id, _ in fused[: self.rerank_top_n]]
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
