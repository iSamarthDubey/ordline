"""SQLAlchemy persistence for SHA-256 deduplicated documents and verified extractions."""

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from src.core.db import Base


class DocumentRecord(Base):
    """Ingested client document (bank statement, invoice, GSTR-2B JSON) with SHA-256 dedup."""

    __tablename__ = "ca_documents"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    client_id: Mapped[int] = mapped_column(
        ForeignKey("ca_clients.id", ondelete="CASCADE"), nullable=False
    )
    doc_type: Mapped[str] = mapped_column(String(40), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    math_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    basis_digest: Mapped[str | None] = mapped_column(String(64), nullable=True)
    extracted_payload: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    raw_text_masked: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        UniqueConstraint("client_id", "sha256", name="uq_ca_document_client_sha256"),
        Index("ix_ca_documents_client_type", "client_id", "doc_type"),
    )
