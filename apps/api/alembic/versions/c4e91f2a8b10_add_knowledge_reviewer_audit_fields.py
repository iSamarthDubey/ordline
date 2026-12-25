"""Add reviewer audit fields to knowledge_document_versions."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c4e91f2a8b10"
down_revision: str | Sequence[str] | None = "a17c6d90e251"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "knowledge_document_versions",
        sa.Column("verified_by", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "knowledge_document_versions",
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "knowledge_document_versions",
        sa.Column("verification_notes", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("knowledge_document_versions", "verification_notes")
    op.drop_column("knowledge_document_versions", "verified_at")
    op.drop_column("knowledge_document_versions", "verified_by")
