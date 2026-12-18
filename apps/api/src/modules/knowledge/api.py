

"""API endpoints for shared regulatory and government knowledge."""
from datetime import UTC, date, datetime
from pathlib import PurePath
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, UploadFile
from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import get_settings
from src.core.db import get_db
from src.modules.ingestion.parsers import PdfExtractionError
from src.modules.knowledge.extraction import extract_knowledge_document
from src.modules.knowledge.file_validation import validate_file_signature
from src.modules.knowledge.models import (
    KnowledgeDocumentVersion,
    KnowledgeSource,
)
from src.modules.knowledge.storage import (
    calculate_sha256,
    knowledge_storage_root,
    store_knowledge_document,
)

router = APIRouter(prefix="/knowledge", tags=["Shared Knowledge"])


class _StrictDTO(BaseModel):
    model_config = ConfigDict(
        frozen=True,
        extra="forbid",
        str_strip_whitespace=True,
    )


class CreateKnowledgeSourceRequest(_StrictDTO):
    title: str = Field(min_length=1, max_length=300)
    category: str = Field(min_length=1, max_length=40)
    jurisdiction: str = Field(min_length=1, max_length=40)
    issuing_authority: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)


class KnowledgeSourceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: str
    jurisdiction: str
    issuing_authority: str
    description: str | None


@router.post(
    "/sources",
    response_model=KnowledgeSourceResponse,
    status_code=201,
)
async def create_knowledge_source(
    body: CreateKnowledgeSourceRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> KnowledgeSourceResponse:
    source = KnowledgeSource(**body.model_dump())
    db.add(source)

    try:
        await db.commit()
        await db.refresh(source)
    except IntegrityError as err:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Knowledge source conflicts with an existing record.",
        ) from err

    return KnowledgeSourceResponse.model_validate(source)


@router.get(
    "/sources",
    response_model=list[KnowledgeSourceResponse],
)
async def list_knowledge_sources(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[KnowledgeSourceResponse]:
    sources = await db.scalars(
        select(KnowledgeSource).order_by(KnowledgeSource.id)
    )
    return [
        KnowledgeSourceResponse.model_validate(source)
        for source in sources.all()
    ]


class CreateKnowledgeVersionRequest(_StrictDTO):
    source_id: int = Field(gt=0)
    version_label: str = Field(min_length=1, max_length=120)
    publication_date: date | None = None
    effective_from: date | None = None
    effective_to: date | None = None
    official_url: AnyHttpUrl


class KnowledgeVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source_id: int
    version_label: str
    publication_date: date | None
    effective_from: date | None
    effective_to: date | None
    official_url: str | None
    file_sha256: str | None
    storage_key: str | None
    original_filename: str | None = None
    extracted_sha256: str | None = None
    extracted_storage_key: str | None = None
    extraction_status: str = "not_started"
    extraction_error: str | None = None
    status: str
    verified_by: str | None = None
    verified_at: datetime | None = None
    verification_notes: str | None = None

    @field_validator("extraction_status", mode="before")
    @classmethod
    def _default_extraction_status(cls, value: str | None) -> str:
        return value or "not_started"


@router.post(
    "/versions",
    response_model=KnowledgeVersionResponse,
    status_code=201,
)
async def create_knowledge_version(
    body: CreateKnowledgeVersionRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> KnowledgeVersionResponse:
    source = await db.get(KnowledgeSource, body.source_id)

    if source is None:
        raise HTTPException(
            status_code=404,
            detail="Knowledge source not found.",
        )

    version = KnowledgeDocumentVersion(
        source_id=body.source_id,
        version_label=body.version_label,
        publication_date=body.publication_date,
        effective_from=body.effective_from,
        effective_to=body.effective_to,
        official_url=str(body.official_url),
        status="pending",
        extraction_status="not_started",
    )

    db.add(version)

    try:
        await db.commit()
        await db.refresh(version)
    except IntegrityError as err:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Document version conflicts with an existing version.",
        ) from err

    return KnowledgeVersionResponse.model_validate(version)


@router.get(
    "/versions",
    response_model=list[KnowledgeVersionResponse],
)
async def list_knowledge_versions(
    db: Annotated[AsyncSession, Depends(get_db)],
    source_id: int | None = Query(default=None, gt=0),
) -> list[KnowledgeVersionResponse]:
    stmt = select(KnowledgeDocumentVersion).order_by(KnowledgeDocumentVersion.id.desc())
    if source_id is not None:
        stmt = stmt.where(KnowledgeDocumentVersion.source_id == source_id)
    versions = await db.scalars(stmt)
    return [KnowledgeVersionResponse.model_validate(v) for v in versions.all()]


class VerifyKnowledgeVersionRequest(_StrictDTO):
    effective_from: date | None = None
    effective_to: date | None = None
    publication_date: date | None = None
    verified_by: str | None = Field(default=None, min_length=2, max_length=120)
    verification_notes: str | None = Field(default=None, max_length=2000)


@router.post(
    "/versions/{version_id}/verify",
    response_model=KnowledgeVersionResponse,
)
async def verify_knowledge_version(
    version_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    body: VerifyKnowledgeVersionRequest | None = None,
    x_reviewer_id: Annotated[str | None, Header()] = None,
) -> KnowledgeVersionResponse:
    version = await db.get(KnowledgeDocumentVersion, version_id)
    if version is None:
        raise HTTPException(status_code=404, detail="Knowledge version not found.")
    if version.status not in {"pending", "verified"}:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot verify a knowledge version in '{version.status}' status.",
        )

    eff_from = (
        body.effective_from
        if body and body.effective_from is not None
        else version.effective_from
    )
    eff_to = (
        body.effective_to
        if body and body.effective_to is not None
        else version.effective_to
    )
    pub_date = (
        body.publication_date
        if body and body.publication_date is not None
        else version.publication_date
    )
    if eff_from is not None and eff_to is not None and eff_to < eff_from:
        raise HTTPException(status_code=422, detail="effective_to cannot precede effective_from.")
    if eff_from is None and pub_date is None:
        raise HTTPException(
            status_code=422,
            detail="Provide effective_from or publication_date before verifying a version.",
        )

    reviewer = (
        (body.verified_by if body else None)
        or (x_reviewer_id.strip() if x_reviewer_id else None)
        or "ca-reviewer"
    )
    version.effective_from = eff_from
    version.effective_to = eff_to
    version.publication_date = pub_date
    version.verified_by = reviewer
    version.verified_at = datetime.now(UTC)
    if body and body.verification_notes is not None:
        version.verification_notes = body.verification_notes
    version.status = "verified"
    await db.commit()
    await db.refresh(version)
    return KnowledgeVersionResponse.model_validate(version)


@router.post(
    "/versions/{version_id}/status",
    response_model=KnowledgeVersionResponse,
)
async def transition_knowledge_version_status(
    version_id: int,
    status: Literal["rejected", "superseded"],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> KnowledgeVersionResponse:
    version = await db.get(KnowledgeDocumentVersion, version_id)
    if version is None:
        raise HTTPException(status_code=404, detail="Knowledge version not found.")
    if status == "rejected" and version.status != "pending":
        raise HTTPException(status_code=409, detail="Only pending versions can be rejected.")
    if status == "superseded" and version.status not in {"verified", "ingested"}:
        raise HTTPException(
            status_code=409,
            detail="Only verified or ingested versions can be superseded.",
        )
    version.status = status
    await db.commit()
    await db.refresh(version)
    return KnowledgeVersionResponse.model_validate(version)

MAX_KNOWLEDGE_FILE_SIZE = 50_000_000

ALLOWED_KNOWLEDGE_CONTENT_TYPES = {
    ".pdf": {"application/pdf"},
    ".html": {"text/html"},
    ".htm": {"text/html"},
    ".txt": {"text/plain"},
    ".md": {"text/markdown", "text/plain"},
    ".csv": {"text/csv", "text/plain", "application/vnd.ms-excel"},
    ".json": {"application/json", "text/plain"},
    ".xml": {"application/xml", "text/xml", "text/plain"},
    ".docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    },
    ".odt": {"application/vnd.oasis.opendocument.text"},
    ".rtf": {"application/rtf", "text/rtf"},
    ".xlsx": {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    },
    ".pptx": {
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    },
}

class KnowledgeUploadResponse(BaseModel):
    version_id: int
    source_id: int
    filename: str
    file_sha256: str
    storage_key: str
    status: str


@router.post(
    "/versions/{version_id}/upload",
    response_model=KnowledgeUploadResponse,
)
async def upload_knowledge_document(
    version_id: int,
    file: Annotated[UploadFile, File()],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> KnowledgeUploadResponse:
    version = await db.get(KnowledgeDocumentVersion, version_id)

    if version is None:
        raise HTTPException(status_code=404, detail="Knowledge version not found.")

    if version.status != "pending":
        raise HTTPException(
            status_code=409,
            detail="Only pending knowledge versions accept uploads.",
        )

    filename = PurePath((file.filename or "").replace("\\", "/")).name
    extension = PurePath(filename).suffix.lower()
    allowed_types = ALLOWED_KNOWLEDGE_CONTENT_TYPES.get(extension)

    if not filename or not allowed_types:
        raise HTTPException(status_code=415, detail="Unsupported document format.")

    if file.content_type not in allowed_types:
        raise HTTPException(status_code=415, detail="File content type does not match.")

    content = await file.read(MAX_KNOWLEDGE_FILE_SIZE + 1)

    if not content:
        raise HTTPException(status_code=422, detail="Uploaded file is empty.")

    if len(content) > MAX_KNOWLEDGE_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds 50 MB limit.")

    if not validate_file_signature(filename, content):
        raise HTTPException(
            status_code=415,
            detail="File content does not match a supported file format.",
        )
    digest = calculate_sha256(content)

    try:
        storage_key = store_knowledge_document(content, digest)
    except ValueError as err:
        raise HTTPException(status_code=500, detail="Document integrity failure.") from err

    version.file_sha256 = digest
    version.storage_key = storage_key
    version.original_filename = filename
    version.extraction_status = "not_started"
    version.extracted_sha256 = None
    version.extracted_storage_key = None
    version.extraction_error = None

    await db.commit()
    await db.refresh(version)

    return KnowledgeUploadResponse(
        version_id=version.id,
        source_id=version.source_id,
        filename=filename,
        file_sha256=digest,
        storage_key=storage_key,
        status=version.status,
    )


class KnowledgeExtractionResponse(BaseModel):
    version_id: int
    extraction_status: str
    extracted_sha256: str
    extracted_storage_key: str
    character_count: int
    page_count: int


@router.post(
    "/versions/{version_id}/extract",
    response_model=KnowledgeExtractionResponse,
)
async def extract_uploaded_knowledge_document(
    version_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> KnowledgeExtractionResponse:
    version = await db.get(KnowledgeDocumentVersion, version_id)
    if version is None:
        raise HTTPException(status_code=404, detail="Knowledge version not found.")
    if version.status in {"rejected", "superseded"}:
        raise HTTPException(status_code=409, detail="This version cannot be extracted.")
    if not version.storage_key or not version.file_sha256 or not version.original_filename:
        raise HTTPException(
            status_code=409, detail="A stored upload is required before extraction."
        )

    root = knowledge_storage_root()
    source_path = (root / version.storage_key).resolve()
    if root not in source_path.parents or not source_path.is_file():
        raise HTTPException(status_code=500, detail="Stored document path is invalid or missing.")

    content = source_path.read_bytes()
    if calculate_sha256(content) != version.file_sha256:
        raise HTTPException(status_code=500, detail="Stored document failed its SHA-256 check.")

    try:
        extracted = extract_knowledge_document(version.original_filename, content)
        extracted_bytes = extracted.full_text.encode("utf-8")
        extracted_digest = calculate_sha256(extracted_bytes)
        extracted_key = store_knowledge_document(extracted_bytes, extracted_digest)
    except (ValueError, PdfExtractionError) as exc:
        version.extraction_status = "failed"
        version.extraction_error = str(exc)[:2000]
        await db.commit()
        raise HTTPException(status_code=422, detail="Document extraction failed.") from exc

    version.extracted_sha256 = extracted_digest
    version.extracted_storage_key = extracted_key
    version.extraction_status = "succeeded"
    version.extraction_error = None
    await db.commit()

    return KnowledgeExtractionResponse(
        version_id=version.id,
        extraction_status=version.extraction_status,
        extracted_sha256=extracted_digest,
        extracted_storage_key=extracted_key,
        character_count=len(extracted.full_text),
        page_count=len(extracted.pages),
    )


@router.post("/versions/{version_id}/ingest")
async def ingest_verified_knowledge_document(
    version_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, int | str]:
    version = await db.get(KnowledgeDocumentVersion, version_id)
    if version is None:
        raise HTTPException(status_code=404, detail="Knowledge version not found.")
    if version.status not in {"verified", "ingested"}:
        raise HTTPException(
            status_code=409,
            detail="Only manually verified knowledge versions can be ingested.",
        )
    if version.extraction_status != "succeeded" or not version.extracted_storage_key:
        raise HTTPException(status_code=409, detail="Successful extraction is required.")

    root = knowledge_storage_root()
    extracted_path = (root / version.extracted_storage_key).resolve()
    if root not in extracted_path.parents or not extracted_path.is_file():
        raise HTTPException(status_code=500, detail="Extracted document is missing.")

    extracted_bytes = extracted_path.read_bytes()
    if calculate_sha256(extracted_bytes) != version.extracted_sha256:
        raise HTTPException(status_code=500, detail="Extracted text failed its SHA-256 check.")

    source = await db.get(KnowledgeSource, version.source_id)
    if source is None:
        raise HTTPException(status_code=500, detail="Knowledge source record is missing.")

    settings = get_settings()
    payload = {
        "source_name": version.original_filename or source.title,
        "act_name": source.title,
        "markdown_text": extracted_bytes.decode("utf-8"),
        "knowledge_document_version_id": version.id,
    }
    headers = {}
    if settings.AI_SERVICE_TOKEN:
        headers["Authorization"] = f"Bearer {settings.AI_SERVICE_TOKEN}"
    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                f"{settings.AI_SERVICE_URL.rstrip('/')}/api/v1/rag/ingest/markdown",
                headers=headers,
                json=payload,
            )
            response.raise_for_status()
            result = response.json()
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail="AI ingestion service could not complete the request.",
        ) from exc

    version.status = "ingested"
    await db.commit()
    return {
        "version_id": version.id,
        "status": version.status,
        "unique_processed": int(result.get("unique_processed", 0)),
    }
