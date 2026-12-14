"""Outbound TallyPrime Windows Bridge Protocol (Ledger Sync, Pending XML Pull, Ack)."""

from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.db import get_db
from src.modules.accounting.engine import (
    TallyVoucher,
    TallyVoucherLine,
    export_tally_voucher_batch_xml,
)
from src.modules.accounting.models import DraftVoucher
from src.modules.clients.api import ClientService
from src.modules.clients.models import ClientTallyLedger

router = APIRouter(prefix="/connectors/tally", tags=["Tally Bridge"])


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class SyncedLedgerItem(_StrictDTO):
    ledger_name: str = Field(min_length=1, max_length=200)
    parent_group: str = Field(min_length=1, max_length=120)
    gstin: str | None = Field(default=None, max_length=15)
    tds_section: str | None = Field(default=None, max_length=20)


class SyncTallyLedgersRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    ledgers: list[SyncedLedgerItem] = Field(min_length=1, max_length=5000)


class PendingTallyBatchResponse(BaseModel):
    client_id: int
    company_name: str
    voucher_count: int
    guids: list[UUID]
    tally_xml: str | None


class TallyAckItem(_StrictDTO):
    guid: UUID
    status: Literal["synced", "failed"]
    tally_master_id: str | None = Field(default=None, max_length=120)
    error: str | None = Field(default=None, max_length=300)


class TallyAckRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    results: list[TallyAckItem] = Field(min_length=1, max_length=500)


class TallyAckSummary(BaseModel):
    synced: int
    failed: int


@router.post("/ledgers/sync")
async def sync_tally_ledgers(
    body: SyncTallyLedgersRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> dict[str, int]:
    """Receive synced Ledger Masters from the client's local TallyPrime bridge."""
    await ClientService(db).require_client(body.client_id)
    now = datetime.now(UTC)
    rows = [
        {
            "client_id": body.client_id,
            "ledger_name": item.ledger_name,
            "parent_group": item.parent_group,
            "gstin": item.gstin,
            "tds_section": item.tds_section,
            "synced_at": now,
        }
        for item in body.ledgers
    ]
    stmt = insert(ClientTallyLedger).values(rows)
    upsert = stmt.on_conflict_do_update(
        constraint="uq_client_tally_ledger",
        set_={
            "parent_group": stmt.excluded.parent_group,
            "gstin": stmt.excluded.gstin,
            "tds_section": stmt.excluded.tds_section,
            "synced_at": now,
        },
    )
    await db.execute(upsert)
    await db.commit()
    return {"client_id": body.client_id, "synced_ledgers": len(rows)}


@router.get("/pending", response_model=PendingTallyBatchResponse)
async def pull_pending_vouchers(
    db: Annotated[AsyncSession, Depends(get_db)],
    client_id: int = Query(gt=0),
    limit: int = Query(default=100, ge=1, le=500),
) -> PendingTallyBatchResponse:
    """Pull queued_for_tally vouchers as a ready-to-import TallyPrime XML envelope."""
    client = await ClientService(db).require_client(client_id)
    rows = list(
        (
            await db.scalars(
                select(DraftVoucher)
                .where(
                    DraftVoucher.client_id == client_id,
                    DraftVoucher.status == "queued_for_tally",
                )
                .order_by(DraftVoucher.id)
                .limit(limit)
            )
        ).all()
    )
    if not rows:
        return PendingTallyBatchResponse(
            client_id=client_id,
            company_name=client.tally_company_name,
            voucher_count=0,
            guids=[],
            tally_xml=None,
        )

    vouchers = [
        TallyVoucher(
            guid=row.guid,
            voucher_date=row.voucher_date,
            voucher_type=row.voucher_type,  # type: ignore[arg-type]
            reference=row.reference,
            narration=row.narration,
            lines=tuple(
                TallyVoucherLine(
                    ledger_name=line["ledger_name"],
                    is_debit=line["is_debit"],
                    amount=Decimal(line["amount"]),
                )
                for line in row.lines_json
            ),
        )
        for row in rows
    ]
    xml_payload = export_tally_voucher_batch_xml(
        company_name=client.tally_company_name, vouchers=vouchers
    )
    return PendingTallyBatchResponse(
        client_id=client_id,
        company_name=client.tally_company_name,
        voucher_count=len(vouchers),
        guids=[v.guid for v in vouchers],
        tally_xml=xml_payload,
    )


@router.post("/ack", response_model=TallyAckSummary)
async def acknowledge_tally_push(
    body: TallyAckRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> TallyAckSummary:
    """Mark queued vouchers as synced_to_tally or sync_failed using GUID receipts."""
    await ClientService(db).require_client(body.client_id)
    by_guid = {item.guid: item for item in body.results}
    rows = list(
        (
            await db.scalars(
                select(DraftVoucher)
                .where(
                    DraftVoucher.client_id == body.client_id,
                    DraftVoucher.guid.in_(list(by_guid)),
                )
                .with_for_update()
            )
        ).all()
    )
    if len(rows) != len(by_guid):
        raise HTTPException(status_code=404, detail="One or more voucher GUIDs not found.")

    now = datetime.now(UTC)
    synced = 0
    failed = 0
    for row in rows:
        item = by_guid[row.guid]
        if item.status == "synced":
            row.status = "synced_to_tally"
            row.tally_master_id = item.tally_master_id
            row.sync_error = None
            row.synced_at = now
            synced += 1
        else:
            row.status = "sync_failed"
            row.sync_error = item.error or "Unknown Tally XML import failure."
            failed += 1
    await db.commit()
    return TallyAckSummary(synced=synced, failed=failed)
