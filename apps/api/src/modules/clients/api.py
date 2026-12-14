"""Thin API and service for Client Workspaces, Tally Ledgers, and Tier-1 Mapping Rules."""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.db import get_db
from src.modules.clients.models import ClientTallyLedger, ClientWorkspace, MappingRule
from src.modules.ingestion.engine import validate_gstin_checksum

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
        client = ClientWorkspace(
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
        if client is None:
            raise HTTPException(status_code=404, detail="Client workspace not found.")
        return client

    async def list_clients(self) -> list[ClientWorkspace]:
        rows = await self.db.scalars(select(ClientWorkspace).order_by(ClientWorkspace.id))
        return list(rows.all())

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
