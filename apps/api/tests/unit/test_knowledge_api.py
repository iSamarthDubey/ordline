
from datetime import date
from io import BytesIO
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from starlette.datastructures import UploadFile as StarletteUploadFile

from src.modules.knowledge.api import (
    CreateKnowledgeSourceRequest,
    CreateKnowledgeVersionRequest,
    VerifyKnowledgeVersionRequest,
    create_knowledge_source,
    create_knowledge_version,
    list_knowledge_sources,
    upload_knowledge_document,
    verify_knowledge_version,
)
from src.modules.knowledge.models import KnowledgeDocumentVersion, KnowledgeSource


@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    db.get = AsyncMock()
    db.scalars = AsyncMock()
    return db


@pytest.mark.asyncio
async def test_create_knowledge_source(mock_db):
    body = CreateKnowledgeSourceRequest(
        title="Income-tax Act, 1961",
        category="legislation",
        jurisdiction="central",
        issuing_authority="Government of India",
    )

    async def refresh(source):
        source.id = 1

    mock_db.refresh.side_effect = refresh

    result = await create_knowledge_source(body, mock_db)

    assert result.id == 1
    assert result.title == "Income-tax Act, 1961"
    mock_db.add.assert_called_once()
    mock_db.commit.assert_awaited_once()

@pytest.mark.asyncio
async def test_create_knowledge_version_starts_pending(mock_db):
    mock_db.get.return_value = KnowledgeSource(
        id=1,
        title="Income-tax Act, 1961",
        category="legislation",
        jurisdiction="central",
        issuing_authority="Government of India",
    )

    async def refresh(version):
        version.id = 10

    mock_db.refresh.side_effect = refresh

    body = CreateKnowledgeVersionRequest(
        source_id=1,
        version_label="2026-current",
        official_url="https://example.gov.in/income-tax-act",
    )

    result = await create_knowledge_version(body, mock_db)

    assert result.id == 10
    assert result.source_id == 1
    assert result.status == "pending"
    mock_db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_create_knowledge_version_rejects_missing_source(mock_db):
    mock_db.get.return_value = None

    body = CreateKnowledgeVersionRequest(
        source_id=999,
        version_label="2026-current",
        official_url="https://example.gov.in/income-tax-act",
    )

    with pytest.raises(HTTPException) as exc:
        await create_knowledge_version(body, mock_db)

    assert exc.value.status_code == 404
    mock_db.commit.assert_not_awaited()


@pytest.mark.asyncio
async def test_create_knowledge_source_rejects_duplicate(mock_db):
    mock_db.commit.side_effect = IntegrityError(
        "duplicate",
        {},
        Exception("unique constraint"),
    )

    body = CreateKnowledgeSourceRequest(
        title="Income-tax Act, 1961",
        category="legislation",
        jurisdiction="central",
        issuing_authority="Government of India",
    )

    with pytest.raises(HTTPException) as exc:
        await create_knowledge_source(body, mock_db)

    assert exc.value.status_code == 409
    mock_db.rollback.assert_awaited_once()


@pytest.mark.asyncio
async def test_list_knowledge_sources(mock_db):
    source = KnowledgeSource(
        id=1,
        title="Income-tax Act, 1961",
        category="legislation",
        jurisdiction="central",
        issuing_authority="Government of India",
    )

    result = MagicMock()
    result.all.return_value = [source]
    mock_db.scalars.return_value = result

    sources = await list_knowledge_sources(mock_db)

    assert len(sources) == 1
    assert sources[0].title == "Income-tax Act, 1961"

@pytest.mark.asyncio
async def test_upload_knowledge_document_success(mock_db, tmp_path, monkeypatch):
    from src.core.config import get_settings

    monkeypatch.setattr(
        get_settings(),
        "KNOWLEDGE_STORAGE_DIR",
        str(tmp_path),
    )

    version = KnowledgeDocumentVersion(
        id=10,
        source_id=1,
        version_label="2026-current",
        official_url="https://example.gov.in/act",
        extraction_status="not_started",
        status="pending",
    )
    mock_db.get.return_value = version

    file = StarletteUploadFile(
        filename="act.pdf",
        file=BytesIO(b"%PDF-1.7 test document"),
        headers={"content-type": "application/pdf"},
    )

    result = await upload_knowledge_document(10, file, mock_db)

    assert result.version_id == 10
    assert result.status == "pending"
    assert version.file_sha256 is not None
    assert version.storage_key is not None
    mock_db.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_upload_rejects_missing_version(mock_db):
    mock_db.get.return_value = None

    file = StarletteUploadFile(
        filename="act.pdf",
        file=BytesIO(b"%PDF-1.7 test"),
        headers={"content-type": "application/pdf"},
    )

    with pytest.raises(HTTPException) as exc:
        await upload_knowledge_document(999, file, mock_db)

    assert exc.value.status_code == 404


@pytest.mark.asyncio
async def test_upload_rejects_forged_pdf(mock_db):
    version = KnowledgeDocumentVersion(
        id=10,
        source_id=1,
        version_label="2026-current",
        official_url="https://example.gov.in/act",
        extraction_status="not_started",
        status="pending",
    )
    mock_db.get.return_value = version

    file = StarletteUploadFile(
        filename="act.pdf",
        file=BytesIO(b"not a PDF"),
        headers={"content-type": "application/pdf"},
    )

    with pytest.raises(HTTPException) as exc:
        await upload_knowledge_document(10, file, mock_db)

    assert exc.value.status_code == 415
    mock_db.commit.assert_not_awaited()


@pytest.mark.asyncio
async def test_verify_knowledge_version_requires_date_and_sets_verified(mock_db):
    version = KnowledgeDocumentVersion(
        id=10,
        source_id=1,
        version_label="2026-current",
        official_url="https://example.gov.in/act",
        extraction_status="not_started",
        status="pending",
    )
    mock_db.get.return_value = version

    with pytest.raises(HTTPException) as exc:
        await verify_knowledge_version(10, mock_db)
    assert exc.value.status_code == 422

    verified = await verify_knowledge_version(
        10,
        mock_db,
        VerifyKnowledgeVersionRequest(
            effective_from=date(2026, 4, 1),
            verified_by="ca-partner",
            verification_notes="Checked against Finance Act.",
        ),
    )
    assert verified.status == "verified"
    assert verified.effective_from == date(2026, 4, 1)
    assert verified.verified_by == "ca-partner"
    assert verified.verified_at is not None
    mock_db.commit.assert_awaited_once()