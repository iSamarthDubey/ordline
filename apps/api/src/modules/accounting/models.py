"""SQLAlchemy persistence for Double-Entry Draft Vouchers and Tally sync state."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    String,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from src.core.db import Base


class DraftVoucher(Base):
    """HITL-governed accounting voucher moving from draft -> queued_for_tally -> synced_to_tally."""

    __tablename__ = "ca_draft_vouchers"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    client_id: Mapped[int] = mapped_column(
        ForeignKey("ca_clients.id", ondelete="CASCADE"), nullable=False
    )
    document_id: Mapped[int | None] = mapped_column(
        ForeignKey("ca_documents.id", ondelete="SET NULL"), nullable=True
    )
    guid: Mapped[UUID] = mapped_column(Uuid, nullable=False, unique=True)
    voucher_date: Mapped[str] = mapped_column(String(8), nullable=False)
    voucher_type: Mapped[str] = mapped_column(String(20), nullable=False)
    reference: Mapped[str] = mapped_column(String(120), nullable=False)
    narration: Mapped[str] = mapped_column(String(500), nullable=False)
    lines_json: Mapped[list[dict]] = mapped_column(JSONB, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    source_tier: Mapped[str] = mapped_column(String(32), nullable=False, default="manual")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft")
    audit_flags_json: Mapped[list[dict]] = mapped_column(JSONB, nullable=False, default=list)
    tally_master_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    sync_error: Mapped[str | None] = mapped_column(String(300), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'queued_for_tally', 'synced_to_tally', 'sync_failed', 'rejected')",
            name="ck_ca_draft_voucher_status",
        ),
        CheckConstraint("confidence >= 0.0 AND confidence <= 1.0", name="ck_ca_voucher_conf"),
        Index("ix_ca_vouchers_client_status", "client_id", "status"),
    )
