"""Unified Postgres storage for Hybrid RAG: pgvector (HNSW) + tsvector (GIN) + strict scope."""

from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column

from src.core.config import get_settings
from src.core.db import Base

_settings = get_settings()


class RagKnowledgeChunk(Base):
    """Stores contextualized chunks for Client Episodic Memory and Statutory Tax Law.

    Both dense embeddings and full-text tsvectors live in one ACID table so
    metadata pre-filtering is guaranteed before any similarity ranking occurs.
    """

    __tablename__ = "rag_knowledge_chunks"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    scope: Mapped[str] = mapped_column(String(32), nullable=False)
    client_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    scope_key: Mapped[str] = mapped_column(String(64), nullable=False)
    content_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    source_name: Mapped[str] = mapped_column(String(255), nullable=False)
    context_header: Mapped[str] = mapped_column(String(300), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    contextualized_text: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[list[float]] = mapped_column(Vector(_settings.EMBEDDING_DIM), nullable=False)
    embedding_model: Mapped[str] = mapped_column(
        String(120), nullable=False, default=_settings.EMBEDDING_MODEL
    )
    pack_version: Mapped[str | None] = mapped_column(String(40), nullable=True)
    search_tsv: Mapped[str] = mapped_column(TSVECTOR, nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "(scope = 'client_memory' AND client_id IS NOT NULL AND client_id > 0 "
            "AND scope_key = 'client:' || client_id::text) OR "
            "(scope = 'statutory_law' AND client_id IS NULL AND scope_key = 'statutory_law')",
            name="ck_rag_scope_client_isolation",
        ),
        UniqueConstraint("scope_key", "content_sha256", name="uq_rag_scope_content_hash"),
        Index("ix_rag_scope_client_active", "scope", "client_id", "is_active"),
        Index(
            "ix_rag_embedding_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
        Index("ix_rag_search_tsv_gin", "search_tsv", postgresql_using="gin"),
    )
