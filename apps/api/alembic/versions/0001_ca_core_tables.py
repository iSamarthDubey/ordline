"""Create core CA client, ledger, mapping rule, document vault, and draft voucher tables."""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_ca_core_tables"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "ca_clients",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("pan", sa.String(length=10), nullable=True),
        sa.Column("gstin", sa.String(length=15), nullable=True),
        sa.Column("tan", sa.String(length=10), nullable=True),
        sa.Column("tally_company_name", sa.String(length=200), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("length(btrim(name)) > 0", name="ck_ca_client_name"),
        sa.CheckConstraint(
            "length(btrim(tally_company_name)) > 0", name="ck_ca_client_tally_company"
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "ca_client_tally_ledgers",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("ledger_name", sa.String(length=200), nullable=False),
        sa.Column("parent_group", sa.String(length=120), nullable=False),
        sa.Column("gstin", sa.String(length=15), nullable=True),
        sa.Column("tds_section", sa.String(length=20), nullable=True),
        sa.Column(
            "synced_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["client_id"], ["ca_clients.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("client_id", "ledger_name", name="uq_client_tally_ledger"),
    )
    op.create_index("ix_client_tally_ledgers_client", "ca_client_tally_ledgers", ["client_id"])

    op.create_table(
        "ca_mapping_rules",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("match_token", sa.String(length=160), nullable=False),
        sa.Column("ledger_name", sa.String(length=200), nullable=False),
        sa.Column("voucher_type", sa.String(length=20), nullable=False),
        sa.Column("gst_treatment", sa.String(length=120), nullable=False),
        sa.Column("tds_section", sa.String(length=20), nullable=False),
        sa.Column("hit_count", sa.Integer(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["client_id"], ["ca_clients.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("client_id", "match_token", name="uq_client_mapping_token"),
    )
    op.create_index("ix_client_mapping_rules_client", "ca_mapping_rules", ["client_id"])

    op.create_table(
        "ca_documents",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("doc_type", sa.String(length=40), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("sha256", sa.String(length=64), nullable=False),
        sa.Column("math_verified", sa.Boolean(), nullable=False),
        sa.Column("basis_digest", sa.String(length=64), nullable=True),
        sa.Column("extracted_payload", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("raw_text_masked", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["client_id"], ["ca_clients.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("client_id", "sha256", name="uq_ca_document_client_sha256"),
    )
    op.create_index("ix_ca_documents_client_type", "ca_documents", ["client_id", "doc_type"])

    op.create_table(
        "ca_draft_vouchers",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("document_id", sa.BigInteger(), nullable=True),
        sa.Column("guid", sa.Uuid(), nullable=False),
        sa.Column("voucher_date", sa.String(length=8), nullable=False),
        sa.Column("voucher_type", sa.String(length=20), nullable=False),
        sa.Column("reference", sa.String(length=120), nullable=False),
        sa.Column("narration", sa.String(length=500), nullable=False),
        sa.Column("lines_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("source_tier", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("audit_flags_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("tally_master_id", sa.String(length=120), nullable=True),
        sa.Column("sync_error", sa.String(length=300), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'queued_for_tally', 'synced_to_tally', 'sync_failed', 'rejected')",
            name="ck_ca_draft_voucher_status",
        ),
        sa.CheckConstraint("confidence >= 0.0 AND confidence <= 1.0", name="ck_ca_voucher_conf"),
        sa.ForeignKeyConstraint(["client_id"], ["ca_clients.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["document_id"], ["ca_documents.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("guid"),
    )
    op.create_index("ix_ca_vouchers_client_status", "ca_draft_vouchers", ["client_id", "status"])


def downgrade() -> None:
    op.drop_index("ix_ca_vouchers_client_status", table_name="ca_draft_vouchers")
    op.drop_table("ca_draft_vouchers")
    op.drop_index("ix_ca_documents_client_type", table_name="ca_documents")
    op.drop_table("ca_documents")
    op.drop_index("ix_client_mapping_rules_client", table_name="ca_mapping_rules")
    op.drop_table("ca_mapping_rules")
    op.drop_index("ix_client_tally_ledgers_client", table_name="ca_client_tally_ledgers")
    op.drop_table("ca_client_tally_ledgers")
    op.drop_table("ca_clients")
