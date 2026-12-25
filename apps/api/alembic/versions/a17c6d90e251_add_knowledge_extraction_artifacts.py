"""Add shared knowledge extraction artifacts and original filenames."""

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "a17c6d90e251"
down_revision: str | Sequence[str] | None = "eb912d1a32ee"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "knowledge_document_versions",
        sa.Column("original_filename", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "knowledge_document_versions",
        sa.Column("extracted_sha256", sa.String(length=64), nullable=True),
    )
    op.add_column(
        "knowledge_document_versions",
        sa.Column("extracted_storage_key", sa.String(length=500), nullable=True),
    )
    op.add_column(
        "knowledge_document_versions",
        sa.Column(
            "extraction_status",
            sa.String(length=20),
            server_default="not_started",
            nullable=False,
        ),
    )
    op.add_column(
        "knowledge_document_versions",
        sa.Column("extraction_error", sa.Text(), nullable=True),
    )
    op.create_check_constraint(
        "ck_knowledge_document_extraction_status",
        "knowledge_document_versions",
        "extraction_status IN ('not_started', 'succeeded', 'failed')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_knowledge_document_extraction_status",
        "knowledge_document_versions",
        type_="check",
    )
    op.drop_column("knowledge_document_versions", "extraction_error")
    op.drop_column("knowledge_document_versions", "extraction_status")
    op.drop_column("knowledge_document_versions", "extracted_storage_key")
    op.drop_column("knowledge_document_versions", "extracted_sha256")
    op.drop_column("knowledge_document_versions", "original_filename")
