
"""Database models for shared regulatory and government knowledge."""

from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from src.core.db import Base


class KnowledgeSource(Base):
    """Identifies an original legal instrument or official publication."""

    __tablename__ = "knowledge_sources"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    jurisdiction: Mapped[str] = mapped_column(String(40), nullable=False)
    issuing_authority: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        UniqueConstraint(
            "title",
            "jurisdiction",
            name="uq_knowledge_source_title_jurisdiction",
        ),
        CheckConstraint(
            "category IN ("
            "'legislation', 'rules_and_regulations', 'notification', "
            "'circular_and_instruction', 'court_judgment', "
            "'professional_standard', 'government_publication', "
            "'regulatory_publication', 'official_form_and_guidance'"
            ")",
            name="ck_knowledge_source_category",
        ),
        CheckConstraint(
            "jurisdiction IN ('central', 'state', 'union_territory', 'international')",
            name="ck_knowledge_source_jurisdiction",
        ),
    )


class KnowledgeDocumentVersion(Base):
    """A specific published or amended version of a knowledge source."""

    __tablename__ = "knowledge_document_versions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    source_id: Mapped[int] = mapped_column(
        ForeignKey("knowledge_sources.id", ondelete="RESTRICT"),
        nullable=False,
    )
    version_label: Mapped[str] = mapped_column(String(120), nullable=False)
    publication_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    effective_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    effective_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    official_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    file_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    storage_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    extracted_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    extracted_storage_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    extraction_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="not_started", server_default="not_started"
    )
    extraction_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="pending", server_default="pending"
    )
    verified_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    verification_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        UniqueConstraint(
            "source_id",
            "version_label",
            name="uq_knowledge_document_source_version",
        ),
        CheckConstraint(
            "status IN ('pending', 'verified', 'ingested', 'rejected', 'superseded')",
            name="ck_knowledge_document_version_status",
        ),
        CheckConstraint(
            "extraction_status IN ('not_started', 'succeeded', 'failed')",
            name="ck_knowledge_document_extraction_status",
        ),
        CheckConstraint(
            "effective_to IS NULL OR effective_from IS NULL "
            "OR effective_to >= effective_from",
            name="ck_knowledge_document_effective_dates",
        ),
    )
