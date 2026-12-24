"""Ingestion endpoints: SHA-256 document vault, bank CSV math verification, and invoices."""

import hashlib
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.ai_client import AiServiceClient, get_ai_client
from src.core.db import get_db
from src.modules.clients.api import ClientService
from src.modules.ingestion.engine import (
    BankStatementVerification,
    verify_bank_statement,
)
from src.modules.ingestion.models import DocumentRecord
from src.modules.ingestion.parsers import (
    PdfExtractionError,
    PdfPlumberExtractor,
    is_image_upload,
    mask_sensitive_identifiers,
    parse_and_verify_gst_invoice_text,
    parse_bank_statement_csv,
    parse_gstr2b_json,
    render_document_to_data_uris,
)
from src.modules.reconcile.engine import GSTIN, GSTInvoiceRecord, ReturnPeriod

router = APIRouter(prefix="/ingestion", tags=["Ingestion & Math Gate"])


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class IngestBankCSVRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    filename: str = Field(min_length=1, max_length=255)
    opening_balance: Decimal = Field(max_digits=18, decimal_places=2, allow_inf_nan=False)
    csv_text: str = Field(min_length=1, max_length=2_000_000)


class IngestBankCSVResponse(BaseModel):
    document_id: int
    deduplicated: bool
    verification: BankStatementVerification


class IngestInvoiceTextRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    filename: str = Field(min_length=1, max_length=255)
    recipient_gstin: GSTIN
    return_period: ReturnPeriod
    invoice_text: str = Field(min_length=1, max_length=250_000)


class IngestInvoiceTextResponse(BaseModel):
    document_id: int
    deduplicated: bool
    invoice: GSTInvoiceRecord


@router.post("/bank-csv", response_model=IngestBankCSVResponse, status_code=201)
async def ingest_bank_csv(
    body: IngestBankCSVRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> IngestBankCSVResponse:
    await ClientService(db).require_client(body.client_id)
    sha = hashlib.sha256(body.csv_text.encode()).hexdigest()
    existing = await db.scalar(
        select(DocumentRecord).where(
            DocumentRecord.client_id == body.client_id,
            DocumentRecord.sha256 == sha,
        )
    )
    try:
        rows = parse_bank_statement_csv(body.csv_text)
        verification = verify_bank_statement(opening_balance=body.opening_balance, rows=rows)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    if existing is not None:
        return IngestBankCSVResponse(
            document_id=existing.id, deduplicated=True, verification=verification
        )

    doc = DocumentRecord(
        client_id=body.client_id,
        doc_type="bank_statement",
        filename=body.filename,
        sha256=sha,
        math_verified=verification.verified,
        basis_digest=verification.basis_digest,
        extracted_payload={
            "opening_balance": str(verification.opening_balance),
            "closing_balance": str(verification.closing_balance),
            "row_count": verification.row_count,
            "rows": [
                {
                    **row.model_dump(mode="json"),
                    "narration": mask_sensitive_identifiers(row.narration),
                }
                for row in rows
            ],
        },
        raw_text_masked=mask_sensitive_identifiers(body.csv_text[:20_000]),
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return IngestBankCSVResponse(document_id=doc.id, deduplicated=False, verification=verification)


@router.post("/invoice-text", response_model=IngestInvoiceTextResponse, status_code=201)
async def ingest_invoice_text(
    body: IngestInvoiceTextRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> IngestInvoiceTextResponse:
    await ClientService(db).require_client(body.client_id)
    sha = hashlib.sha256(body.invoice_text.encode()).hexdigest()
    existing = await db.scalar(
        select(DocumentRecord).where(
            DocumentRecord.client_id == body.client_id,
            DocumentRecord.sha256 == sha,
        )
    )
    try:
        invoice = parse_and_verify_gst_invoice_text(
            body.invoice_text,
            recipient_gstin=body.recipient_gstin,
            return_period=body.return_period,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    if existing is not None:
        return IngestInvoiceTextResponse(
            document_id=existing.id, deduplicated=True, invoice=invoice
        )

    doc = DocumentRecord(
        client_id=body.client_id,
        doc_type="purchase_invoice",
        filename=body.filename,
        sha256=sha,
        math_verified=True,
        extracted_payload=invoice.model_dump(mode="json"),
        raw_text_masked=mask_sensitive_identifiers(body.invoice_text),
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return IngestInvoiceTextResponse(document_id=doc.id, deduplicated=False, invoice=invoice)


class IngestGSTR2BRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    filename: str = Field(min_length=1, max_length=255)
    raw_json: str = Field(min_length=2, max_length=10_000_000)
    recipient_gstin: GSTIN | None = None
    return_period: ReturnPeriod | None = None


class IngestGSTR2BResponse(BaseModel):
    document_id: int
    deduplicated: bool
    invoice_count: int
    invoices: tuple[GSTInvoiceRecord, ...]


@router.post("/gstr2b-json", response_model=IngestGSTR2BResponse, status_code=201)
async def ingest_gstr2b_json(
    body: IngestGSTR2BRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> IngestGSTR2BResponse:
    await ClientService(db).require_client(body.client_id)
    sha = hashlib.sha256(body.raw_json.encode()).hexdigest()
    existing = await db.scalar(
        select(DocumentRecord).where(
            DocumentRecord.client_id == body.client_id,
            DocumentRecord.sha256 == sha,
        )
    )
    try:
        invoices = parse_gstr2b_json(
            body.raw_json,
            recipient_gstin=body.recipient_gstin,
            return_period=body.return_period,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    if existing is not None:
        return IngestGSTR2BResponse(
            document_id=existing.id,
            deduplicated=True,
            invoice_count=len(invoices),
            invoices=invoices,
        )

    doc = DocumentRecord(
        client_id=body.client_id,
        doc_type="gstr2b",
        filename=body.filename,
        sha256=sha,
        math_verified=True,
        extracted_payload={"invoices": [inv.model_dump(mode="json") for inv in invoices]},
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return IngestGSTR2BResponse(
        document_id=doc.id,
        deduplicated=False,
        invoice_count=len(invoices),
        invoices=invoices,
    )


class ExtractPdfResponse(BaseModel):
    filename: str
    masked_text: str


class DocumentSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    doc_type: str
    filename: str
    math_verified: bool
    basis_digest: str | None
    created_at: datetime


@router.get("/documents", response_model=list[DocumentSummaryResponse])
async def list_documents(
    db: Annotated[AsyncSession, Depends(get_db)],
    client_id: int = Query(gt=0),
    doc_type: str | None = Query(default=None),
) -> list[DocumentRecord]:
    await ClientService(db).require_client(client_id)
    stmt = select(DocumentRecord).where(DocumentRecord.client_id == client_id)
    if doc_type is not None:
        stmt = stmt.where(DocumentRecord.doc_type == doc_type)
    rows = await db.scalars(stmt.order_by(DocumentRecord.id.desc()))
    return list(rows.all())


class BankPdfToCsvResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    filename: str
    masked_text: str
    csv_text: str
    opening_balance: str
    row_count: int


async def _extract_masked_text(
    file: UploadFile,
    ai_client: AiServiceClient,
    *,
    password: str | None = None,
    document_hint: str = "invoice",
) -> tuple[str, str]:
    content = await file.read(10_000_001)
    if len(content) > 10_000_000:
        raise HTTPException(status_code=413, detail="File exceeds 10 MB upload limit.")

    filename = file.filename or "document.pdf"
    text = ""
    if not is_image_upload(filename, file.content_type):
        try:
            text = PdfPlumberExtractor().extract_text(content, password=password)
        except PdfExtractionError as err:
            if "no selectable text" not in str(err).lower():
                raise HTTPException(status_code=422, detail=str(err)) from err

    if not text:
        try:
            page_uris = render_document_to_data_uris(
                content, filename=filename, content_type=file.content_type
            )
            text = await ai_client.ocr_images(images=page_uris, document_hint=document_hint)
        except (PdfExtractionError, ValueError) as err:
            raise HTTPException(status_code=422, detail=str(err)) from err
        except Exception as err:
            raise HTTPException(status_code=502, detail=f"Vision OCR failed: {err}") from err

    return filename, mask_sensitive_identifiers(text)


@router.post("/extract-pdf", response_model=ExtractPdfResponse)
async def extract_pdf_text(
    file: Annotated[UploadFile, File()],
    ai_client: Annotated[AiServiceClient, Depends(get_ai_client)],
    password: Annotated[str | None, Form()] = None,
) -> ExtractPdfResponse:
    """Extract text from digital PDFs, or fall back to Vision OCR for scanned PDFs/images."""
    filename, masked = await _extract_masked_text(
        file, ai_client, password=password, document_hint="invoice"
    )
    return ExtractPdfResponse(filename=filename, masked_text=masked)


@router.post("/bank-pdf-to-csv", response_model=BankPdfToCsvResponse)
async def bank_pdf_to_csv(
    file: Annotated[UploadFile, File()],
    ai_client: Annotated[AiServiceClient, Depends(get_ai_client)],
    password: Annotated[str | None, Form()] = None,
) -> BankPdfToCsvResponse:
    """Extract bank PDF/image statement text and structure rows into CSV for math gate."""
    filename, masked = await _extract_masked_text(
        file, ai_client, password=password, document_hint="bank statement"
    )
    try:
        parsed = await ai_client.parse_bank_text(masked_text=masked)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"Bank PDF parsing failed: {err}") from err

    return BankPdfToCsvResponse(
        filename=filename,
        masked_text=masked,
        csv_text=str(parsed.get("csv_text") or ""),
        opening_balance=str(parsed.get("opening_balance") or "0.00"),
        row_count=int(parsed.get("row_count") or 0),  # type: ignore[arg-type]
    )
