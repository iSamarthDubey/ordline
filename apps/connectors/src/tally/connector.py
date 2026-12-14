"""TallyPrime XML HTTP connector implementing `AccountingConnector`."""

from uuid import UUID

import httpx

from src.core.protocols import ConnectorHealth, PushItemReceipt, SyncedLedger
from src.tally.xml_protocol import (
    TallyXMLError,
    build_ledger_export_xml,
    build_ping_xml,
    parse_tally_import_response,
    parse_tally_ledgers_xml,
    parse_xml_safe,
    split_voucher_batch_xml,
)


class TallyPrimeConnector:
    """Outbound connector talking to TallyPrime XML Server on `localhost:9000`."""

    provider = "tallyprime"

    def __init__(
        self,
        *,
        tally_url: str = "http://127.0.0.1:9000",
        timeout: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.tally_url = tally_url.rstrip("/")
        self.timeout = timeout
        self._transport = transport

    async def _post_xml(self, xml_body: str) -> str:
        headers = {"Content-Type": "application/xml; charset=utf-8"}
        async with httpx.AsyncClient(
            base_url=self.tally_url,
            timeout=self.timeout,
            transport=self._transport,
        ) as client:
            resp = await client.post("/", content=xml_body.encode("utf-8"), headers=headers)
            resp.raise_for_status()
            return resp.text

    async def healthcheck(self, company_name: str | None = None) -> ConnectorHealth:
        try:
            raw = await self._post_xml(build_ping_xml(company_name=company_name))
            parse_xml_safe(raw)
        except (httpx.HTTPError, TallyXMLError) as exc:
            return ConnectorHealth(
                provider=self.provider,
                reachable=False,
                detail=f"TallyPrime unreachable or invalid XML ({type(exc).__name__}): {exc}",
            )
        return ConnectorHealth(
            provider=self.provider,
            reachable=True,
            detail=f"TallyPrime XML server reachable at {self.tally_url}.",
        )

    async def fetch_ledgers(self, company_name: str) -> tuple[SyncedLedger, ...]:
        xml_req = build_ledger_export_xml(company_name=company_name)
        raw_resp = await self._post_xml(xml_req)
        return parse_tally_ledgers_xml(raw_resp)

    async def _push_single(self, *, guid: UUID, single_xml: str) -> PushItemReceipt:
        try:
            raw = await self._post_xml(single_xml)
            parsed = parse_tally_import_response(raw)
        except (httpx.HTTPError, TallyXMLError) as exc:
            return PushItemReceipt(
                guid=guid, status="failed", error=f"{type(exc).__name__}: {exc}"[:300]
            )
        if parsed.is_clean_success:
            return PushItemReceipt(
                guid=guid, status="synced", tally_master_id=parsed.last_voucher_id
            )
        err_msg = "; ".join(parsed.line_errors) or "TallyPrime rejected voucher import."
        return PushItemReceipt(guid=guid, status="failed", error=err_msg[:300])

    async def push_voucher_batch(
        self,
        *,
        company_name: str,
        guids: tuple[UUID, ...],
        payload_xml: str,
    ) -> tuple[PushItemReceipt, ...]:
        if not guids:
            return ()

        try:
            batch_raw = await self._post_xml(payload_xml)
            parsed = parse_tally_import_response(batch_raw)
        except (httpx.HTTPError, TallyXMLError) as exc:
            err = f"{type(exc).__name__}: {exc}"[:300]
            return tuple(PushItemReceipt(guid=g, status="failed", error=err) for g in guids)

        if parsed.is_clean_success:
            master_id = parsed.last_voucher_id if len(guids) == 1 else None
            return tuple(
                PushItemReceipt(guid=g, status="synced", tally_master_id=master_id)
                for g in guids
            )

        if len(guids) == 1:
            err_msg = "; ".join(parsed.line_errors) or "TallyPrime rejected voucher import."
            return (PushItemReceipt(guid=guids[0], status="failed", error=err_msg[:300]),)

        # Partial batch failure: replay single-voucher envelopes so valid vouchers still sync
        # cleanly (Tally deduplicates by GUID) and the exact failing voucher reports LINEERROR.
        singles = split_voucher_batch_xml(batch_xml=payload_xml, company_name=company_name)
        single_map = dict(singles)
        receipts: list[PushItemReceipt] = []
        for guid in guids:
            single_xml = single_map.get(guid)
            if single_xml is None:
                receipts.append(
                    PushItemReceipt(
                        guid=guid,
                        status="failed",
                        error="Voucher GUID missing from batch XML envelope.",
                    )
                )
            else:
                receipts.append(await self._push_single(guid=guid, single_xml=single_xml))
        return tuple(receipts)
