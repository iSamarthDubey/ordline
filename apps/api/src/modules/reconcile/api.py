"""Thin HTTP endpoints for deterministic GST, TDS, Tax Audit, AIS, ITR, and BRS forms."""

from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.db import get_db
from src.modules.accounting.models import DraftVoucher
from src.modules.clients.api import ClientService
from src.modules.ingestion.models import DocumentRecord
from src.modules.reconcile.ais_reconcile import parse_ais_json, reconcile_client_records
from src.modules.reconcile.challan_281 import (
    Challan281Input,
    Challan281Summary,
    build_challan_281,
)
from src.modules.reconcile.engine import (
    GSTIN,
    BankReconciliationReport,
    BankTxnForRecon,
    BookPaymentRecord,
    GSTInvoiceRecord,
    GSTReconciliationReport,
    ReturnPeriod,
    reconcile_bank_vs_books,
    reconcile_gstr2b,
)
from src.modules.reconcile.exporters import build_brs_workbook, build_gstr2b_workbook
from src.modules.reconcile.form16_pdf import generate_form16_part_b_pdf
from src.modules.reconcile.gst_returns import (
    GSTR3BSummary,
    OutwardSupplyRecord,
    build_gstr3b_summary,
)
from src.modules.reconcile.itr_export import ITRDraftDocument, build_itr_draft_json
from src.modules.reconcile.statutory_docs import (
    TAN as StatutoryTAN,
)
from src.modules.reconcile.statutory_docs import (
    AISData,
    BankInterestSummary,
    FinancialYear,
    Form16Data,
    Quarter,
    ReconciliationReport,
    SalaryTdsRow,
)
from src.modules.reconcile.tax_audit import (
    ExpenseAuditEntry,
    Form3CDClauseSummary,
    evaluate_tax_audit_flags,
)
from src.modules.reconcile.tds_24q import TDS24QPreview, build_tds_24q_preview
from src.modules.reconcile.tds_26q import (
    TAN,
    TDS26QSummary,
    VendorPaymentForTDS,
    build_tds_26q_summary,
)

router = APIRouter(prefix="/reconcile", tags=["Reconciliation"])


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class GSTR2BReconcileRequest(_StrictDTO):
    return_period: ReturnPeriod
    recipient_gstin: GSTIN
    purchase_register: list[GSTInvoiceRecord] = Field(default_factory=list, max_length=5000)
    gstr2b_entries: list[GSTInvoiceRecord] = Field(default_factory=list, max_length=5000)
    tolerance: Decimal = Field(default=Decimal("1.00"), ge=0, decimal_places=2)


class BankReconRequest(_StrictDTO):
    account_masked: str = Field(min_length=4, max_length=32)
    period_label: str = Field(min_length=1, max_length=120)
    bank_lines: list[BankTxnForRecon] = Field(min_length=1, max_length=10000)
    ledger_payments: list[BookPaymentRecord] = Field(default_factory=list, max_length=10000)
    tolerance: Decimal = Field(default=Decimal("1.00"), ge=0, decimal_places=2)


@router.post("/gstr2b", response_model=GSTReconciliationReport)
async def run_gstr2b_reconcile(
    body: GSTR2BReconcileRequest,
) -> GSTReconciliationReport:
    try:
        return reconcile_gstr2b(
            return_period=body.return_period,
            recipient_gstin=body.recipient_gstin,
            purchase_register=body.purchase_register,
            gstr2b_entries=body.gstr2b_entries,
            tolerance=body.tolerance,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


@router.post("/brs", response_model=BankReconciliationReport)
async def run_bank_reconcile(body: BankReconRequest) -> BankReconciliationReport:
    try:
        return reconcile_bank_vs_books(
            account_masked=body.account_masked,
            period_label=body.period_label,
            bank_lines=body.bank_lines,
            ledger_payments=body.ledger_payments,
            tolerance=body.tolerance,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


@router.post("/gstr2b/workbook", response_class=Response)
async def download_gstr2b_workbook(body: GSTR2BReconcileRequest) -> Response:
    try:
        report = reconcile_gstr2b(
            return_period=body.return_period,
            recipient_gstin=body.recipient_gstin,
            purchase_register=body.purchase_register,
            gstr2b_entries=body.gstr2b_entries,
            tolerance=body.tolerance,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    xlsx = build_gstr2b_workbook(report)
    return Response(
        xlsx,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="gstr2b-review.xlsx"'},
    )


@router.post("/brs/workbook", response_class=Response)
async def download_brs_workbook(body: BankReconRequest) -> Response:
    try:
        report = reconcile_bank_vs_books(
            account_masked=body.account_masked,
            period_label=body.period_label,
            bank_lines=body.bank_lines,
            ledger_payments=body.ledger_payments,
            tolerance=body.tolerance,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    xlsx = build_brs_workbook(report)
    return Response(
        xlsx,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="brs-review.xlsx"'},
    )


class TDS26QRequest(_StrictDTO):
    financial_year: FinancialYear
    quarter: Quarter
    deductor_tan: TAN
    payments: list[VendorPaymentForTDS] = Field(min_length=1, max_length=5000)


@router.post("/tds-26q", response_model=TDS26QSummary)
async def preview_tds_26q(body: TDS26QRequest) -> TDS26QSummary:
    try:
        return build_tds_26q_summary(
            financial_year=body.financial_year,
            quarter=body.quarter,
            deductor_tan=body.deductor_tan,
            payments=body.payments,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


class GSTR3BRequest(_StrictDTO):
    gstin: GSTIN
    return_period: ReturnPeriod
    outward_supplies: list[OutwardSupplyRecord] = Field(default_factory=list, max_length=5000)
    eligible_itc_invoices: list[GSTInvoiceRecord] = Field(default_factory=list, max_length=5000)


@router.post("/gstr-3b", response_model=GSTR3BSummary)
async def preview_gstr3b(body: GSTR3BRequest) -> GSTR3BSummary:
    return build_gstr3b_summary(
        gstin=body.gstin,
        return_period=body.return_period,
        outward_supplies=body.outward_supplies,
        eligible_itc_invoices=body.eligible_itc_invoices,
    )


class TDS24QRequest(_StrictDTO):
    financial_year: FinancialYear
    quarter: Quarter
    employer_tan: StatutoryTAN
    salary_rows: list[SalaryTdsRow] = Field(min_length=1, max_length=5000)


@router.post("/tds-24q", response_model=TDS24QPreview)
async def preview_tds_24q(body: TDS24QRequest) -> TDS24QPreview:
    try:
        return build_tds_24q_preview(
            financial_year=body.financial_year,
            quarter=body.quarter,
            employer_tan=body.employer_tan,
            salary_rows=body.salary_rows,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


@router.post("/challan-281", response_model=Challan281Summary)
async def preview_challan_281(body: Challan281Input) -> Challan281Summary:
    return build_challan_281(body)


class TaxAuditRequest(_StrictDTO):
    financial_year: FinancialYear
    client_label: str = Field(min_length=1, max_length=200)
    entries: list[ExpenseAuditEntry] = Field(default_factory=list, max_length=5000)


@router.post("/tax-audit", response_model=Form3CDClauseSummary)
async def evaluate_tax_audit(body: TaxAuditRequest) -> Form3CDClauseSummary:
    return evaluate_tax_audit_flags(
        financial_year=body.financial_year,
        client_label=body.client_label,
        entries=body.entries,
    )


class AISJsonRequest(_StrictDTO):
    raw_json: str = Field(min_length=2, max_length=10_000_000)


@router.post("/parse-ais-json", response_model=AISData)
async def parse_ais_json_endpoint(body: AISJsonRequest) -> AISData:
    try:
        return parse_ais_json(body.raw_json)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


class AISForm16ReconcileRequest(_StrictDTO):
    financial_year: FinancialYear
    client_label: str = Field(min_length=1, max_length=200)
    form16: Form16Data | None = None
    ais: AISData | None = None
    bank_summaries: list[BankInterestSummary] = Field(default_factory=list, max_length=50)
    tolerance: Decimal = Field(default=Decimal("1.00"), ge=0, decimal_places=2)


@router.post("/ais-form16", response_model=ReconciliationReport)
async def reconcile_ais_form16(body: AISForm16ReconcileRequest) -> ReconciliationReport:
    return reconcile_client_records(
        financial_year=body.financial_year,
        client_label=body.client_label,
        form16=body.form16,
        ais=body.ais,
        bank_summaries=body.bank_summaries,
        tolerance=body.tolerance,
    )


class ITRDraftRequest(_StrictDTO):
    form16: Form16Data
    ais: AISData | None = None
    regime: Literal["new", "old"] = "new"
    itr_form: Literal["ITR-1", "ITR-4"] = "ITR-1"


@router.post("/itr-draft", response_model=ITRDraftDocument)
async def generate_itr_draft(body: ITRDraftRequest) -> ITRDraftDocument:
    return build_itr_draft_json(
        form16=body.form16,
        ais=body.ais,
        regime=body.regime,
        itr_form=body.itr_form,
    )


class Form16PDFRequest(_StrictDTO):
    form16: Form16Data
    employee_name: str = Field(min_length=1, max_length=200)
    computed_tax: Decimal | None = Field(default=None, ge=0, decimal_places=2)


@router.post("/form16-pdf", response_class=Response)
async def download_form16_part_b_pdf(body: Form16PDFRequest) -> Response:
    pdf_bytes = generate_form16_part_b_pdf(
        body.form16,
        employee_name=body.employee_name,
        computed_tax=body.computed_tax,
    )
    return Response(
        pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="form16-part-b-draft.pdf"'},
    )


class ClientGSTR2BRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    return_period: ReturnPeriod
    tolerance: Decimal = Field(default=Decimal("1.00"), ge=0, decimal_places=2)


async def _load_client_gstr2b_report(
    db: AsyncSession, body: ClientGSTR2BRequest
) -> GSTReconciliationReport:
    client = await ClientService(db).require_client(body.client_id)
    if not client.gstin:
        raise HTTPException(
            status_code=422, detail="Configure a valid GSTIN on the active client workspace first."
        )
    docs = list(
        (
            await db.scalars(
                select(DocumentRecord).where(
                    DocumentRecord.client_id == body.client_id,
                    DocumentRecord.doc_type.in_(["purchase_invoice", "gstr2b"]),
                )
            )
        ).all()
    )
    purchase_register: list[GSTInvoiceRecord] = []
    gstr2b_entries: list[GSTInvoiceRecord] = []
    for doc in docs:
        if doc.doc_type == "purchase_invoice" and isinstance(doc.extracted_payload, dict):
            inv = GSTInvoiceRecord.model_validate(doc.extracted_payload)
            if inv.return_period == body.return_period:
                purchase_register.append(inv)
        elif doc.doc_type == "gstr2b" and isinstance(doc.extracted_payload, dict):
            for raw in doc.extracted_payload.get("invoices", []):
                inv = GSTInvoiceRecord.model_validate(raw)
                if inv.return_period == body.return_period:
                    gstr2b_entries.append(inv)
    if not purchase_register and not gstr2b_entries:
        raise HTTPException(
            status_code=422,
            detail=f"No ingested purchase invoices or GSTR-2B JSON found for {body.return_period}.",
        )
    return reconcile_gstr2b(
        return_period=body.return_period,
        recipient_gstin=client.gstin,
        purchase_register=purchase_register,
        gstr2b_entries=gstr2b_entries,
        tolerance=body.tolerance,
    )


@router.post("/gstr2b/from-client", response_model=GSTReconciliationReport)
async def run_client_gstr2b_reconcile(
    body: ClientGSTR2BRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> GSTReconciliationReport:
    return await _load_client_gstr2b_report(db, body)


@router.post("/gstr2b/from-client/workbook", response_class=Response)
async def download_client_gstr2b_workbook(
    body: ClientGSTR2BRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Response:
    report = await _load_client_gstr2b_report(db, body)
    xlsx = build_gstr2b_workbook(report)
    return Response(
        xlsx,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="gstr2b-{body.return_period}.xlsx"'},
    )


class ClientTaxAuditRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    financial_year: FinancialYear


@router.post("/tax-audit/from-client", response_model=Form3CDClauseSummary)
async def evaluate_client_tax_audit(
    body: ClientTaxAuditRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Form3CDClauseSummary:
    client = await ClientService(db).require_client(body.client_id)
    vouchers = list(
        (
            await db.scalars(
                select(DraftVoucher).where(
                    DraftVoucher.client_id == body.client_id,
                    DraftVoucher.status != "rejected",
                )
            )
        ).all()
    )
    entries: list[ExpenseAuditEntry] = []
    for v in vouchers:
        if not v.lines_json:
            continue
        first_line = v.lines_json[0]
        amount = Decimal(str(first_line.get("amount", "0.00")))
        if amount <= 0:
            continue
        entries.append(
            ExpenseAuditEntry(
                voucher_ref=v.reference,
                vendor_name=str(first_line.get("ledger_name") or v.narration[:60]),
                amount=amount,
                payment_mode="cash" if "CASH" in v.narration.upper() else "bank",
            )
        )
    return evaluate_tax_audit_flags(
        financial_year=body.financial_year,
        client_label=client.name,
        entries=entries,
    )
