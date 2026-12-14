"""Protocol-first contracts shared across TallyPrime and future ERP connectors."""

from typing import Literal, Protocol
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class StrictDTO(BaseModel):
    """Strict immutable DTO for connector payloads and receipts."""

    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)


class SyncedLedger(StrictDTO):
    """Ledger master normalized from an ERP for Core API sync."""

    ledger_name: str = Field(min_length=1, max_length=200)
    parent_group: str = Field(min_length=1, max_length=120)
    gstin: str | None = Field(default=None, max_length=15)
    tds_section: str | None = Field(default=None, max_length=20)


class PendingVoucherBatch(StrictDTO):
    """Approved voucher batch pulled from Core API."""

    client_id: int = Field(gt=0)
    company_name: str
    voucher_count: int = Field(ge=0)
    guids: tuple[UUID, ...] = ()
    tally_xml: str | None = None


class PushItemReceipt(StrictDTO):
    """Per-GUID delivery outcome returned to Core API `/ack`."""

    guid: UUID
    status: Literal["synced", "failed"]
    tally_master_id: str | None = Field(default=None, max_length=120)
    error: str | None = Field(default=None, max_length=300)


class ConnectorHealth(StrictDTO):
    """Local ERP bridge health snapshot."""

    provider: str
    reachable: bool
    detail: str


class AccountingConnector(Protocol):
    """Adapter contract every ERP bridge (TallyPrime, Busy, Marg) implements."""

    provider: str

    async def healthcheck(self, company_name: str | None = None) -> ConnectorHealth: ...

    async def fetch_ledgers(self, company_name: str) -> tuple[SyncedLedger, ...]: ...

    async def push_voucher_batch(
        self,
        *,
        company_name: str,
        guids: tuple[UUID, ...],
        payload_xml: str,
    ) -> tuple[PushItemReceipt, ...]: ...
