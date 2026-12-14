"""Typed async HTTP client talking to `apps/api` connector endpoints."""

from typing import Any

import httpx
from pydantic import BaseModel

from src.core.protocols import PendingVoucherBatch, PushItemReceipt, SyncedLedger


class AckSummary(BaseModel):
    synced: int
    failed: int


class LedgerSyncSummary(BaseModel):
    client_id: int
    synced_ledgers: int


class ApiClient:
    """Thin client for `/api/v1/connectors/tally/*`."""

    def __init__(
        self,
        *,
        base_url: str,
        api_token: str = "",
        timeout: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_token = api_token
        self.timeout = timeout
        self._transport = transport

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self.api_token:
            headers["Authorization"] = f"Bearer {self.api_token}"
        return headers

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            base_url=self.base_url,
            timeout=self.timeout,
            headers=self._headers(),
            transport=self._transport,
        )

    async def sync_ledgers(
        self, *, client_id: int, ledgers: tuple[SyncedLedger, ...]
    ) -> LedgerSyncSummary:
        if not ledgers:
            return LedgerSyncSummary(client_id=client_id, synced_ledgers=0)
        payload: dict[str, Any] = {
            "client_id": client_id,
            "ledgers": [item.model_dump(mode="json") for item in ledgers],
        }
        async with self._client() as client:
            resp = await client.post("/api/v1/connectors/tally/ledgers/sync", json=payload)
            resp.raise_for_status()
            return LedgerSyncSummary.model_validate(resp.json())

    async def pull_pending_vouchers(
        self, *, client_id: int, limit: int = 100
    ) -> PendingVoucherBatch:
        async with self._client() as client:
            resp = await client.get(
                "/api/v1/connectors/tally/pending",
                params={"client_id": client_id, "limit": limit},
            )
            resp.raise_for_status()
            return PendingVoucherBatch.model_validate(resp.json())

    async def ack_vouchers(
        self, *, client_id: int, results: tuple[PushItemReceipt, ...]
    ) -> AckSummary:
        if not results:
            return AckSummary(synced=0, failed=0)
        payload: dict[str, Any] = {
            "client_id": client_id,
            "results": [item.model_dump(mode="json") for item in results],
        }
        async with self._client() as client:
            resp = await client.post("/api/v1/connectors/tally/ack", json=payload)
            resp.raise_for_status()
            return AckSummary.model_validate(resp.json())
