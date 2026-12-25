"""Thin API and service for Client Workspaces, Tally Ledgers, and Tier-1 Mapping Rules."""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import case, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.db import get_db
from src.modules.accounting.models import DraftVoucher
from src.modules.auth.dependencies import AUTH_ORG_KEY
from src.modules.clients.models import ClientTallyLedger, ClientWorkspace, MappingRule
from src.modules.ingestion.engine import validate_gstin_checksum
from src.modules.ingestion.models import DocumentRecord

router = APIRouter(prefix="/clients", tags=["Clients"])


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class CreateClientRequest(_StrictDTO):
    name: str = Field(min_length=1, max_length=200)
    tally_company_name: str = Field(min_length=1, max_length=200)
    pan: str | None = Field(default=None, pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]$")
    gstin: str | None = Field(
        default=None, pattern=r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$"
    )
    tan: str | None = Field(default=None, pattern=r"^[A-Z]{4}[0-9]{5}[A-Z]$")


class ClientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    tally_company_name: str
    pan: str | None
    gstin: str | None
    tan: str | None


class UpdateClientRequest(_StrictDTO):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    tally_company_name: str | None = Field(default=None, min_length=1, max_length=200)
    pan: str | None = Field(default=None, pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]$")
    gstin: str | None = Field(
        default=None, pattern=r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$"
    )
    tan: str | None = Field(default=None, pattern=r"^[A-Z]{4}[0-9]{5}[A-Z]$")


class ClientSummaryResponse(BaseModel):
    id: int
    name: str
    tally_company_name: str
    pan: str | None
    gstin: str | None
    tan: str | None
    document_count: int
    draft_count: int
    queued_count: int
    synced_count: int
    failed_count: int
    ledger_count: int
    rule_count: int


class MappingRuleDTO(_StrictDTO):
    match_token: str = Field(min_length=2, max_length=160)
    ledger_name: str = Field(min_length=1, max_length=200)
    voucher_type: str = Field(default="Payment", max_length=20)
    gst_treatment: str = Field(default="None", max_length=120)
    tds_section: str = Field(default="None", max_length=20)


class MappingRuleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    match_token: str
    ledger_name: str
    voucher_type: str
    gst_treatment: str
    tds_section: str
    hit_count: int


class TallyLedgerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    ledger_name: str
    parent_group: str
    gstin: str | None
    tds_section: str | None
    synced_at: datetime


def match_tier1_rule(narration: str, rules: list[MappingRule]) -> MappingRule | None:
    """Match normalized narration deterministically against client's Tier-1 rules."""
    haystack = narration.upper()
    # Prefer longest specific token first.
    ordered = sorted(rules, key=lambda r: (-len(r.match_token), -r.hit_count, r.id))
    for rule in ordered:
        if rule.match_token.upper() in haystack:
            return rule
    return None


class ClientService:
    """CRUD and Tier-1 rule management for CA client workspaces."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create_client(self, body: CreateClientRequest) -> ClientWorkspace:
        if body.gstin and not validate_gstin_checksum(body.gstin):
            raise HTTPException(status_code=422, detail="Invalid client GSTIN checksum.")
        org_id = self.db.info.get(AUTH_ORG_KEY)
        if org_id is None:
            raise HTTPException(status_code=403, detail="No active organization selected.")
        client = ClientWorkspace(
            org_id=org_id,
            name=body.name,
            tally_company_name=body.tally_company_name,
            pan=body.pan,
            gstin=body.gstin,
            tan=body.tan,
        )
        self.db.add(client)
        await self.db.commit()
        await self.db.refresh(client)
        return client

    async def require_client(self, client_id: int) -> ClientWorkspace:
        client = await self.db.get(ClientWorkspace, client_id)
        org_id = self.db.info.get(AUTH_ORG_KEY)
        if client is None or (org_id is not None and client.org_id != org_id):
            raise HTTPException(status_code=404, detail="Client workspace not found.")
        return client

    async def list_clients(self) -> list[ClientWorkspace]:
        stmt = select(ClientWorkspace)
        org_id = self.db.info.get(AUTH_ORG_KEY)
        if org_id is not None:
            stmt = stmt.where(ClientWorkspace.org_id == org_id)
        rows = await self.db.scalars(stmt.order_by(ClientWorkspace.id))
        return list(rows.all())

    async def update_client(self, client_id: int, body: UpdateClientRequest) -> ClientWorkspace:
        client = await self.require_client(client_id)
        if body.gstin and not validate_gstin_checksum(body.gstin):
            raise HTTPException(status_code=422, detail="Invalid client GSTIN checksum.")
        if body.name is not None:
            client.name = body.name
        if body.tally_company_name is not None:
            client.tally_company_name = body.tally_company_name
        if "pan" in body.model_fields_set:
            client.pan = body.pan
        if "gstin" in body.model_fields_set:
            client.gstin = body.gstin
        if "tan" in body.model_fields_set:
            client.tan = body.tan
        await self.db.commit()
        await self.db.refresh(client)
        return client

    async def list_client_summaries(self) -> list[ClientSummaryResponse]:
        clients = await self.list_clients()
        if not clients:
            return []

        doc_counts = dict(
            (
                await self.db.execute(
                    select(DocumentRecord.client_id, func.count(DocumentRecord.id)).group_by(
                        DocumentRecord.client_id
                    )
                )
            ).all()
        )
        ledger_counts = dict(
            (
                await self.db.execute(
                    select(ClientTallyLedger.client_id, func.count(ClientTallyLedger.id)).group_by(
                        ClientTallyLedger.client_id
                    )
                )
            ).all()
        )
        rule_counts = dict(
            (
                await self.db.execute(
                    select(MappingRule.client_id, func.count(MappingRule.id)).group_by(
                        MappingRule.client_id
                    )
                )
            ).all()
        )
        voucher_rows = (
            await self.db.execute(
                select(
                    DraftVoucher.client_id,
                    func.sum(case((DraftVoucher.status == "draft", 1), else_=0)),
                    func.sum(case((DraftVoucher.status == "queued_for_tally", 1), else_=0)),
                    func.sum(case((DraftVoucher.status == "synced_to_tally", 1), else_=0)),
                    func.sum(case((DraftVoucher.status == "sync_failed", 1), else_=0)),
                ).group_by(DraftVoucher.client_id)
            )
        ).all()
        voucher_map = {cid: (d or 0, q or 0, s or 0, f or 0) for cid, d, q, s, f in voucher_rows}

        return [
            ClientSummaryResponse(
                id=c.id,
                name=c.name,
                tally_company_name=c.tally_company_name,
                pan=c.pan,
                gstin=c.gstin,
                tan=c.tan,
                document_count=int(doc_counts.get(c.id, 0)),
                draft_count=int(voucher_map.get(c.id, (0, 0, 0, 0))[0]),
                queued_count=int(voucher_map.get(c.id, (0, 0, 0, 0))[1]),
                synced_count=int(voucher_map.get(c.id, (0, 0, 0, 0))[2]),
                failed_count=int(voucher_map.get(c.id, (0, 0, 0, 0))[3]),
                ledger_count=int(ledger_counts.get(c.id, 0)),
                rule_count=int(rule_counts.get(c.id, 0)),
            )
            for c in clients
        ]

    async def list_ledgers(self, client_id: int) -> list[ClientTallyLedger]:
        await self.require_client(client_id)
        rows = await self.db.scalars(
            select(ClientTallyLedger)
            .where(ClientTallyLedger.client_id == client_id)
            .order_by(ClientTallyLedger.ledger_name)
        )
        return list(rows.all())

    async def list_rules(self, client_id: int) -> list[MappingRule]:
        await self.require_client(client_id)
        rows = await self.db.scalars(
            select(MappingRule)
            .where(MappingRule.client_id == client_id)
            .order_by(MappingRule.hit_count.desc(), MappingRule.id)
        )
        return list(rows.all())

    async def upsert_rule(self, client_id: int, rule: MappingRuleDTO) -> MappingRule:
        await self.require_client(client_id)
        token = rule.match_token.upper()
        stmt = (
            insert(MappingRule)
            .values(
                client_id=client_id,
                match_token=token,
                ledger_name=rule.ledger_name,
                voucher_type=rule.voucher_type,
                gst_treatment=rule.gst_treatment,
                tds_section=rule.tds_section,
                hit_count=1,
            )
            .on_conflict_do_update(
                constraint="uq_client_mapping_token",
                set_={
                    "ledger_name": rule.ledger_name,
                    "voucher_type": rule.voucher_type,
                    "gst_treatment": rule.gst_treatment,
                    "tds_section": rule.tds_section,
                    "hit_count": MappingRule.hit_count + 1,
                },
            )
            .returning(MappingRule)
        )
        saved = (await self.db.scalars(stmt)).one()
        await self.db.commit()
        return saved


@router.post("", response_model=ClientResponse, status_code=201)
async def create_client(
    body: CreateClientRequest, db: Annotated[AsyncSession, Depends(get_db)]
) -> ClientWorkspace:
    return await ClientService(db).create_client(body)


@router.get("", response_model=list[ClientResponse])
async def list_clients(db: Annotated[AsyncSession, Depends(get_db)]) -> list[ClientWorkspace]:
    return await ClientService(db).list_clients()


@router.get("/summary", response_model=list[ClientSummaryResponse])
async def list_client_summaries(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[ClientSummaryResponse]:
    return await ClientService(db).list_client_summaries()


@router.patch("/{client_id}", response_model=ClientResponse)
async def update_client(
    client_id: int,
    body: UpdateClientRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ClientWorkspace:
    return await ClientService(db).update_client(client_id, body)


@router.post("/{client_id}/rules", response_model=MappingRuleResponse, status_code=201)
async def upsert_mapping_rule(
    client_id: int,
    body: MappingRuleDTO,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MappingRule:
    return await ClientService(db).upsert_rule(client_id, body)


@router.get("/{client_id}/rules", response_model=list[MappingRuleResponse])
async def list_mapping_rules(
    client_id: int, db: Annotated[AsyncSession, Depends(get_db)]
) -> list[MappingRule]:
    return await ClientService(db).list_rules(client_id)


@router.get("/{client_id}/ledgers", response_model=list[TallyLedgerResponse])
async def list_tally_ledgers(
    client_id: int, db: Annotated[AsyncSession, Depends(get_db)]
) -> list[ClientTallyLedger]:
    return await ClientService(db).list_ledgers(client_id)
