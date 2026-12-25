"""SQLAlchemy models for Client Workspaces, Tally Ledger Masters, and Tier-1 Exact Rules."""

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from src.core.db import Base


class ClientWorkspace(Base):
    """Client workspace holding tax identifiers and accounting company binding."""

    __tablename__ = "clients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    org_id: Mapped[int] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    pan: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gstin: Mapped[str | None] = mapped_column(String(15), nullable=True)
    tan: Mapped[str | None] = mapped_column(String(10), nullable=True)
    tally_company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        CheckConstraint("length(btrim(name)) > 0", name="ck_client_name"),
        CheckConstraint(
            "length(btrim(tally_company_name)) > 0", name="ck_client_tally_company"
        ),
    )


class ClientTallyLedger(Base):
    """Ledger masters pulled from the client's local accounting system."""

    __tablename__ = "client_ledgers"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    client_id: Mapped[int] = mapped_column(
        ForeignKey("clients.id", ondelete="CASCADE"), nullable=False
    )
    ledger_name: Mapped[str] = mapped_column(String(200), nullable=False)
    parent_group: Mapped[str] = mapped_column(String(120), nullable=False)
    gstin: Mapped[str | None] = mapped_column(String(15), nullable=True)
    tds_section: Mapped[str | None] = mapped_column(String(20), nullable=True)
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        UniqueConstraint("client_id", "ledger_name", name="uq_client_ledger"),
        Index("ix_client_ledgers_client", "client_id"),
    )


class MappingRule(Base):
    """Tier-1 deterministic vendor/narration-to-ledger rule (zero LLM cost on match)."""

    __tablename__ = "mapping_rules"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    client_id: Mapped[int] = mapped_column(
        ForeignKey("clients.id", ondelete="CASCADE"), nullable=False
    )
    match_token: Mapped[str] = mapped_column(String(160), nullable=False)
    ledger_name: Mapped[str] = mapped_column(String(200), nullable=False)
    voucher_type: Mapped[str] = mapped_column(String(20), nullable=False)
    gst_treatment: Mapped[str] = mapped_column(String(120), nullable=False, default="None")
    tds_section: Mapped[str] = mapped_column(String(20), nullable=False, default="None")
    hit_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        UniqueConstraint("client_id", "match_token", name="uq_client_mapping_token"),
        Index("ix_client_mapping_rules_client", "client_id"),
    )
