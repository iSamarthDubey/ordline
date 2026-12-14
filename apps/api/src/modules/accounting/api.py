"""Accounting Voucher API, deterministic draft validation, and HITL Approval Queue."""

from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.ai_client import AiServiceClient, get_ai_client
from src.core.db import get_db
from src.modules.accounting.engine import (
    TallyVoucher,
    TallyVoucherLine,
    VoucherType,
    build_bank_entry_voucher,
    build_purchase_invoice_voucher,
)
from src.modules.accounting.models import DraftVoucher
from src.modules.clients.api import ClientService, MappingRuleDTO, match_tier1_rule
from src.modules.ingestion.engine import BankStatementRow
from src.modules.reconcile.engine import GSTInvoiceRecord, detect_audit_flags

router = APIRouter(prefix="/accounting", tags=["Accounting & Vouchers"])


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class CreateDraftVoucherRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    document_id: int | None = Field(default=None, gt=0)
    guid: UUID | None = None
    voucher_date: str = Field(pattern=r"^[0-9]{8}$")
    voucher_type: VoucherType
    reference: str = Field(min_length=1, max_length=120)
    narration: str = Field(min_length=1, max_length=500)
    lines: tuple[TallyVoucherLine, ...] = Field(min_length=2)
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    source_tier: Literal[
        "exact_rule", "hybrid_rag", "llm_fallback", "human_fallback", "manual"
    ] = "manual"


class PurchaseFromInvoiceRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    document_id: int | None = Field(default=None, gt=0)
    voucher_date: str = Field(pattern=r"^[0-9]{8}$")
    supplier_ledger: str = Field(min_length=1, max_length=200)
    expense_ledger: str = Field(min_length=1, max_length=200)
    invoice: GSTInvoiceRecord
    is_msme_vendor: bool = False
    days_unpaid: int = Field(default=0, ge=0)
    blocked_itc_category: bool = False


class DraftFromBankRowRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    document_id: int | None = Field(default=None, gt=0)
    bank_ledger: str = Field(min_length=1, max_length=200)
    fallback_ledger: str = Field(default="Suspense Account", min_length=1, max_length=200)
    row: BankStatementRow


class VoucherResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    document_id: int | None
    guid: UUID
    voucher_date: str
    voucher_type: str
    reference: str
    narration: str
    lines_json: list[dict]
    confidence: float
    source_tier: str
    status: str
    audit_flags_json: list[dict]
    tally_master_id: str | None


class ApproveVouchersRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    voucher_ids: list[int] = Field(min_length=1, max_length=500)
    learn_token: str | None = Field(default=None, min_length=2, max_length=160)
    learned_counterparty_ledger: str | None = Field(default=None, min_length=1, max_length=200)


class ApprovalResult(BaseModel):
    approved_count: int
    queued_guids: list[UUID]


class UpdateDraftVoucherRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    narration: str | None = Field(default=None, min_length=1, max_length=500)
    lines: tuple[TallyVoucherLine, ...] = Field(min_length=2)


class RejectVouchersRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    voucher_ids: list[int] = Field(min_length=1, max_length=500)


class RejectResult(BaseModel):
    rejected_count: int


class AccountingService:
    """Orchestrates balanced draft voucher creation, audit flagging, and HITL approval."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create_draft(
        self,
        *,
        client_id: int,
        voucher: TallyVoucher,
        document_id: int | None = None,
        confidence: float = 1.0,
        source_tier: str = "manual",
        audit_flags: tuple = (),
    ) -> DraftVoucher:
        await ClientService(self.db).require_client(client_id)
        row = DraftVoucher(
            client_id=client_id,
            document_id=document_id,
            guid=voucher.guid,
            voucher_date=voucher.voucher_date,
            voucher_type=voucher.voucher_type,
            reference=voucher.reference,
            narration=voucher.narration,
            lines_json=[
                {
                    "ledger_name": line.ledger_name,
                    "is_debit": line.is_debit,
                    "amount": str(line.amount),
                }
                for line in voucher.lines
            ],
            confidence=confidence,
            source_tier=source_tier,
            status="draft",
            audit_flags_json=[flag.model_dump(mode="json") for flag in audit_flags],
        )
        self.db.add(row)
        await self.db.commit()
        await self.db.refresh(row)
        return row

    async def list_vouchers(self, client_id: int, status: str | None = None) -> list[DraftVoucher]:
        await ClientService(self.db).require_client(client_id)
        stmt = select(DraftVoucher).where(DraftVoucher.client_id == client_id)
        if status is not None:
            stmt = stmt.where(DraftVoucher.status == status)
        rows = await self.db.scalars(stmt.order_by(DraftVoucher.id))
        return list(rows.all())

    async def approve_vouchers(
        self, body: ApproveVouchersRequest, *, ai_client: AiServiceClient | None = None
    ) -> ApprovalResult:
        clients = ClientService(self.db)
        await clients.require_client(body.client_id)
        rows = list(
            (
                await self.db.scalars(
                    select(DraftVoucher)
                    .where(
                        DraftVoucher.client_id == body.client_id,
                        DraftVoucher.id.in_(body.voucher_ids),
                    )
                    .with_for_update()
                )
            ).all()
        )
        if len(rows) != len(set(body.voucher_ids)):
            raise HTTPException(status_code=404, detail="One or more vouchers not found.")
        if any(row.status != "draft" for row in rows):
            raise HTTPException(status_code=409, detail="Only draft vouchers can be approved.")

        now = datetime.now(UTC)
        queued_guids: list[UUID] = []
        for row in rows:
            row.status = "queued_for_tally"
            row.approved_at = now
            queued_guids.append(row.guid)
        await self.db.commit()

        if body.learn_token and body.learned_counterparty_ledger:
            await clients.upsert_rule(
                body.client_id,
                MappingRuleDTO(
                    match_token=body.learn_token,
                    ledger_name=body.learned_counterparty_ledger,
                    voucher_type=rows[0].voucher_type,
                ),
            )
            if ai_client is not None:
                await ai_client.record_mapping_feedback(
                    client_id=body.client_id,
                    vendor_name=body.learned_counterparty_ledger,
                    narration_pattern=body.learn_token,
                    tally_ledger=body.learned_counterparty_ledger,
                )
        return ApprovalResult(approved_count=len(rows), queued_guids=queued_guids)


@router.post("/vouchers/draft", response_model=VoucherResponse, status_code=201)
async def create_draft_voucher(
    body: CreateDraftVoucherRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> DraftVoucher:
    voucher = TallyVoucher(
        guid=body.guid or uuid4(),
        voucher_date=body.voucher_date,
        voucher_type=body.voucher_type,
        reference=body.reference,
        narration=body.narration,
        lines=body.lines,
    )
    return await AccountingService(db).create_draft(
        client_id=body.client_id,
        voucher=voucher,
        document_id=body.document_id,
        confidence=body.confidence,
        source_tier=body.source_tier,
    )


@router.post("/vouchers/purchase-from-invoice", response_model=VoucherResponse, status_code=201)
async def draft_purchase_from_invoice(
    body: PurchaseFromInvoiceRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> DraftVoucher:
    voucher = build_purchase_invoice_voucher(
        voucher_date=body.voucher_date,
        supplier_ledger=body.supplier_ledger,
        expense_ledger=body.expense_ledger,
        invoice=body.invoice,
    )
    gross = body.invoice.taxable_value + body.invoice.total_tax
    flags = detect_audit_flags(
        reference=body.invoice.invoice_number,
        amount=gross,
        payment_mode="credit",
        is_msme_vendor=body.is_msme_vendor,
        days_unpaid=body.days_unpaid,
        blocked_itc_category=body.blocked_itc_category,
    )
    return await AccountingService(db).create_draft(
        client_id=body.client_id,
        voucher=voucher,
        document_id=body.document_id,
        confidence=1.0,
        source_tier="manual",
        audit_flags=flags,
    )


@router.post("/vouchers/draft-from-bank-row", response_model=VoucherResponse, status_code=201)
async def draft_voucher_from_bank_row(
    body: DraftFromBankRowRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    ai_client: Annotated[AiServiceClient, Depends(get_ai_client)],
) -> DraftVoucher:
    clients = ClientService(db)
    rules = await clients.list_rules(body.client_id)
    matched_rule = match_tier1_rule(body.row.narration, rules)
    is_debit = body.row.debit > 0
    amount = body.row.debit if is_debit else body.row.credit

    if matched_rule is not None:
        counterparty = matched_rule.ledger_name
        tier = "exact_rule"
        confidence = 0.98
    else:
        synced_ledgers = await clients.list_ledgers(body.client_id)
        ai_decision = await ai_client.classify_bank_row(
            client_id=body.client_id,
            narration=body.row.narration,
            amount=amount,
            is_debit=is_debit,
            available_ledgers=[ledger.ledger_name for ledger in synced_ledgers],
            fallback_ledger=body.fallback_ledger,
        )
        if ai_decision is not None:
            counterparty = ai_decision.tally_ledger
            tier = ai_decision.source_tier
            confidence = ai_decision.confidence
        else:
            counterparty = body.fallback_ledger
            tier = "human_fallback"
            confidence = 0.20

    voucher = build_bank_entry_voucher(
        client_id=body.client_id,
        row_no=body.row.row_no,
        txn_date=body.row.txn_date,
        narration=body.row.narration,
        reference=body.row.reference or f"ROW-{body.row.row_no}",
        bank_ledger=body.bank_ledger,
        counterparty_ledger=counterparty,
        debit=body.row.debit,
        credit=body.row.credit,
    )
    mode = "cash" if "CASH" in body.row.narration.upper() else "bank"
    flags = detect_audit_flags(reference=voucher.reference, amount=amount, payment_mode=mode)
    return await AccountingService(db).create_draft(
        client_id=body.client_id,
        voucher=voucher,
        document_id=body.document_id,
        confidence=confidence,
        source_tier=tier,
        audit_flags=flags,
    )


@router.get("/vouchers", response_model=list[VoucherResponse])
async def list_vouchers(
    db: Annotated[AsyncSession, Depends(get_db)],
    client_id: int = Query(gt=0),
    status: str | None = Query(default=None),
) -> list[DraftVoucher]:
    return await AccountingService(db).list_vouchers(client_id, status=status)


@router.post("/vouchers/approve", response_model=ApprovalResult)
async def approve_vouchers(
    body: ApproveVouchersRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    ai_client: Annotated[AiServiceClient, Depends(get_ai_client)],
) -> ApprovalResult:
    return await AccountingService(db).approve_vouchers(body, ai_client=ai_client)


@router.patch("/vouchers/{voucher_id}", response_model=VoucherResponse)
async def update_draft_voucher(
    voucher_id: int,
    body: UpdateDraftVoucherRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> DraftVoucher:
    await ClientService(db).require_client(body.client_id)
    row = await db.scalar(
        select(DraftVoucher).where(
            DraftVoucher.id == voucher_id,
            DraftVoucher.client_id == body.client_id,
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Draft voucher not found.")
    if row.status != "draft":
        raise HTTPException(status_code=409, detail="Only draft vouchers can be edited.")
    validated = TallyVoucher(
        guid=row.guid,
        voucher_date=row.voucher_date,
        voucher_type=row.voucher_type,  # type: ignore[arg-type]
        reference=row.reference,
        narration=body.narration or row.narration,
        lines=body.lines,
    )
    row.narration = validated.narration
    row.lines_json = [
        {"ledger_name": line.ledger_name, "is_debit": line.is_debit, "amount": str(line.amount)}
        for line in validated.lines
    ]
    row.source_tier = "human_fallback"
    row.confidence = 1.0
    await db.commit()
    await db.refresh(row)
    return row


@router.post("/vouchers/reject", response_model=RejectResult)
async def reject_vouchers(
    body: RejectVouchersRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> RejectResult:
    await ClientService(db).require_client(body.client_id)
    rows = list(
        (
            await db.scalars(
                select(DraftVoucher)
                .where(
                    DraftVoucher.client_id == body.client_id,
                    DraftVoucher.id.in_(body.voucher_ids),
                )
                .with_for_update()
            )
        ).all()
    )
    if len(rows) != len(set(body.voucher_ids)):
        raise HTTPException(status_code=404, detail="One or more vouchers not found.")
    if any(row.status != "draft" for row in rows):
        raise HTTPException(status_code=409, detail="Only draft vouchers can be rejected.")
    for row in rows:
        row.status = "rejected"
    await db.commit()
    return RejectResult(rejected_count=len(rows))
