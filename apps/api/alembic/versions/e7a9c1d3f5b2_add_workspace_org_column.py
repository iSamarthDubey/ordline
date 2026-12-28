"""Add default workspace org column to clients."""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "e7a9c1d3f5b2"
down_revision: str | Sequence[str] | None = "c4e91f2a8b10"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "clients",
        sa.Column("org_id", sa.Integer(), nullable=False, server_default="1"),
    )
    op.create_index("ix_clients_org_id", "clients", ["org_id"])


def downgrade() -> None:
    op.drop_index("ix_clients_org_id", table_name="clients")
    op.drop_column("clients", "org_id")
