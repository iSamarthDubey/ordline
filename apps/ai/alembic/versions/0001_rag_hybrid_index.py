"""Create pgvector extension and rag_knowledge_chunks hybrid index."""

from collections.abc import Sequence

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

from alembic import op
from src.core.config import get_settings

revision: str = "0001_rag_hybrid_index"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    settings = get_settings()
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.create_table(
        "rag_knowledge_chunks",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("scope", sa.String(length=32), nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=True),
        sa.Column("scope_key", sa.String(length=64), nullable=False),
        sa.Column("content_sha256", sa.String(length=64), nullable=False),
        sa.Column("source_name", sa.String(length=255), nullable=False),
        sa.Column("context_header", sa.String(length=300), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("contextualized_text", sa.Text(), nullable=False),
        sa.Column("embedding", Vector(settings.EMBEDDING_DIM), nullable=False),
        sa.Column(
            "embedding_model",
            sa.String(length=120),
            nullable=False,
            server_default=settings.EMBEDDING_MODEL,
        ),
        sa.Column("pack_version", sa.String(length=40), nullable=True),
        sa.Column("search_tsv", postgresql.TSVECTOR(), nullable=False),
        sa.Column("metadata_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "(scope = 'client_memory' AND client_id IS NOT NULL AND client_id > 0 "
            "AND scope_key = 'client:' || client_id::text) OR "
            "(scope = 'statutory_law' AND client_id IS NULL AND scope_key = 'statutory_law')",
            name="ck_rag_scope_client_isolation",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("scope_key", "content_sha256", name="uq_rag_scope_content_hash"),
    )
    op.create_index(
        "ix_rag_scope_client_active",
        "rag_knowledge_chunks",
        ["scope", "client_id", "is_active"],
        unique=False,
    )
    op.create_index(
        "ix_rag_embedding_hnsw",
        "rag_knowledge_chunks",
        ["embedding"],
        unique=False,
        postgresql_using="hnsw",
        postgresql_ops={"embedding": "vector_cosine_ops"},
    )
    op.create_index(
        "ix_rag_search_tsv_gin",
        "rag_knowledge_chunks",
        ["search_tsv"],
        unique=False,
        postgresql_using="gin",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_rag_search_tsv_gin", table_name="rag_knowledge_chunks", postgresql_using="gin"
    )
    op.drop_index(
        "ix_rag_embedding_hnsw",
        table_name="rag_knowledge_chunks",
        postgresql_using="hnsw",
        postgresql_ops={"embedding": "vector_cosine_ops"},
    )
    op.drop_index("ix_rag_scope_client_active", table_name="rag_knowledge_chunks")
    op.drop_table("rag_knowledge_chunks")
