"""Orchestration cycles syncing ERP masters and flushing queued vouchers."""

import asyncio
import logging

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from src.core.api_client import ApiClient
from src.core.protocols import AccountingConnector, StrictDTO

logger = logging.getLogger(__name__)


class ConnectorSettings(BaseSettings):
    """Runtime settings loaded from environment or `.env`."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    API_URL: str = "http://127.0.0.1:8000"
    API_TOKEN: str = ""
    TALLY_XML_URL: str = "http://127.0.0.1:9000"
    TALLY_COMPANY_NAME: str = ""
    CLIENT_ID: int = 1
    POLL_INTERVAL_SECONDS: float = 15.0
    BATCH_LIMIT: int = 100


class SyncCycleReport(StrictDTO):
    client_id: int = Field(gt=0)
    ledgers_pushed: int = Field(ge=0)
    vouchers_pulled: int = Field(ge=0)
    vouchers_synced: int = Field(ge=0)
    vouchers_failed: int = Field(ge=0)


class ConnectorRunner:
    """Runs single-shot or daemon polling sync between a connector and the API."""

    def __init__(self, *, api: ApiClient, connector: AccountingConnector) -> None:
        self.api = api
        self.connector = connector

    async def sync_ledgers_once(self, *, client_id: int, company_name: str) -> int:
        ledgers = await self.connector.fetch_ledgers(company_name)
        summary = await self.api.sync_ledgers(client_id=client_id, ledgers=ledgers)
        return summary.synced_ledgers

    async def flush_pending_once(self, *, client_id: int, limit: int = 100) -> SyncCycleReport:
        batch = await self.api.pull_pending_vouchers(client_id=client_id, limit=limit)
        if batch.voucher_count == 0 or not batch.tally_xml or not batch.guids:
            return SyncCycleReport(
                client_id=client_id,
                ledgers_pushed=0,
                vouchers_pulled=0,
                vouchers_synced=0,
                vouchers_failed=0,
            )

        receipts = await self.connector.push_voucher_batch(
            company_name=batch.company_name,
            guids=batch.guids,
            payload_xml=batch.tally_xml,
        )
        ack = await self.api.ack_vouchers(client_id=client_id, results=receipts)
        return SyncCycleReport(
            client_id=client_id,
            ledgers_pushed=0,
            vouchers_pulled=batch.voucher_count,
            vouchers_synced=ack.synced,
            vouchers_failed=ack.failed,
        )

    async def run_full_cycle(
        self, *, client_id: int, company_name: str, limit: int = 100
    ) -> SyncCycleReport:
        synced_ledgers = await self.sync_ledgers_once(
            client_id=client_id, company_name=company_name
        )
        voucher_report = await self.flush_pending_once(client_id=client_id, limit=limit)
        return SyncCycleReport(
            client_id=client_id,
            ledgers_pushed=synced_ledgers,
            vouchers_pulled=voucher_report.vouchers_pulled,
            vouchers_synced=voucher_report.vouchers_synced,
            vouchers_failed=voucher_report.vouchers_failed,
        )

    async def watch(
        self,
        *,
        client_id: int,
        company_name: str,
        poll_interval_seconds: float = 15.0,
        limit: int = 100,
        max_cycles: int | None = None,
    ) -> None:
        cycles = 0
        while max_cycles is None or cycles < max_cycles:
            cycles += 1
            try:
                report = await self.flush_pending_once(client_id=client_id, limit=limit)
                if report.vouchers_pulled > 0:
                    logger.info(
                        "client=%s pulled=%s synced=%s failed=%s",
                        client_id,
                        report.vouchers_pulled,
                        report.vouchers_synced,
                        report.vouchers_failed,
                    )
            except Exception as exc:  # noqa: BLE001
                logger.warning("Connector cycle failed (%s): %s", type(exc).__name__, exc)
            if max_cycles is not None and cycles >= max_cycles:
                break
            await asyncio.sleep(poll_interval_seconds)
