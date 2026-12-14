"""End-to-end connector runner & Core API wire-contract tests."""

import json
from uuid import UUID

import httpx
import pytest

from src.cli import build_parser
from src.core.api_client import ApiClient
from src.core.runner import ConnectorRunner
from src.tally.connector import TallyPrimeConnector


def _make_batch_xml(g1: UUID, g2: UUID) -> str:
    return f"""<?xml version="1.0"?>
    <ENVELOPE>
      <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
      <BODY>
        <IMPORTDATA>
          <REQUESTDESC>
            <REPORTNAME>Vouchers</REPORTNAME>
            <STATICVARIABLES><SVCURRENTCOMPANY>Acme Pvt Ltd</SVCURRENTCOMPANY></STATICVARIABLES>
          </REQUESTDESC>
          <REQUESTDATA>
            <TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><GUID>{g1}</GUID></VOUCHER></TALLYMESSAGE>
            <TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><GUID>{g2}</GUID></VOUCHER></TALLYMESSAGE>
          </REQUESTDATA>
        </IMPORTDATA>
      </BODY>
    </ENVELOPE>"""


@pytest.mark.asyncio
async def test_runner_syncs_ledgers_and_matches_api_schema() -> None:
    captured_api_bodies: list[dict] = []

    def _tally_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/"
        return httpx.Response(
            200,
            text=(
                "<ENVELOPE><BODY><DATA><COLLECTION>"
                '<LEDGER NAME="HDFC Bank"><PARENT>Bank Accounts</PARENT></LEDGER>'
                '<LEDGER NAME="AWS India"><PARENT>Sundry Creditors</PARENT>'
                "<PARTYGSTIN>27AABCU9603R1ZM</PARTYGSTIN></LEDGER>"
                "</COLLECTION></DATA></BODY></ENVELOPE>"
            ),
        )

    def _api_handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        captured_api_bodies.append(body)
        return httpx.Response(
            200, json={"client_id": body["client_id"], "synced_ledgers": len(body["ledgers"])}
        )

    runner = ConnectorRunner(
        api=ApiClient(
            base_url="http://api.local", transport=httpx.MockTransport(_api_handler)
        ),
        connector=TallyPrimeConnector(
            tally_url="http://127.0.0.1:9000", transport=httpx.MockTransport(_tally_handler)
        ),
    )
    count = await runner.sync_ledgers_once(client_id=7, company_name="Acme Pvt Ltd")
    assert count == 2
    assert len(captured_api_bodies) == 1
    body = captured_api_bodies[0]
    assert set(body.keys()) == {"client_id", "ledgers"}
    assert body["client_id"] == 7
    assert body["ledgers"][1] == {
        "ledger_name": "AWS India",
        "parent_group": "Sundry Creditors",
        "gstin": "27AABCU9603R1ZM",
        "tds_section": None,
    }


@pytest.mark.asyncio
async def test_runner_partial_batch_error_isolates_failing_guid_and_acks() -> None:
    g1 = UUID("11111111-1111-4111-8111-111111111111")
    g2 = UUID("22222222-2222-4222-8222-222222222222")
    batch_xml = _make_batch_xml(g1, g2)
    ack_payloads: list[dict] = []

    def _tally_handler(request: httpx.Request) -> httpx.Response:
        xml_body = request.content.decode("utf-8")
        if str(g1) in xml_body and str(g2) in xml_body:
            return httpx.Response(
                200,
                text=(
                    "<RESPONSE><CREATED>1</CREATED><ERRORS>1</ERRORS>"
                    "<LINEERROR>Ledger missing</LINEERROR></RESPONSE>"
                ),
            )
        if str(g1) in xml_body:
            return httpx.Response(
                200,
                text="<RESPONSE><ALTERED>1</ALTERED><ERRORS>0</ERRORS><LASTVCHID>501</LASTVCHID></RESPONSE>",
            )
        return httpx.Response(
            200,
            text=(
                "<RESPONSE><ERRORS>1</ERRORS>"
                "<LINEERROR>Ledger 'Bad' not found</LINEERROR></RESPONSE>"
            ),
        )

    def _api_handler(request: httpx.Request) -> httpx.Response:
        if request.method == "GET" and request.url.path == "/api/v1/connectors/tally/pending":
            return httpx.Response(
                200,
                json={
                    "client_id": 7,
                    "company_name": "Acme Pvt Ltd",
                    "voucher_count": 2,
                    "guids": [str(g1), str(g2)],
                    "tally_xml": batch_xml,
                },
            )
        if request.method == "POST" and request.url.path == "/api/v1/connectors/tally/ack":
            body = json.loads(request.content.decode("utf-8"))
            ack_payloads.append(body)
            return httpx.Response(200, json={"synced": 1, "failed": 1})
        raise AssertionError(f"Unexpected API request: {request.method} {request.url}")

    runner = ConnectorRunner(
        api=ApiClient(
            base_url="http://api.local", transport=httpx.MockTransport(_api_handler)
        ),
        connector=TallyPrimeConnector(
            tally_url="http://127.0.0.1:9000", transport=httpx.MockTransport(_tally_handler)
        ),
    )
    report = await runner.flush_pending_once(client_id=7)
    assert report.vouchers_pulled == 2
    assert report.vouchers_synced == 1
    assert report.vouchers_failed == 1
    assert len(ack_payloads) == 1
    results = ack_payloads[0]["results"]
    assert results[0]["status"] == "synced"
    assert results[0]["tally_master_id"] == "501"
    assert results[1]["status"] == "failed"
    assert "Bad" in results[1]["error"]


@pytest.mark.asyncio
async def test_healthcheck_reports_unreachable_on_connect_error() -> None:
    def _failing_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("Connection refused", request=request)

    conn = TallyPrimeConnector(
        tally_url="http://127.0.0.1:9000",
        transport=httpx.MockTransport(_failing_handler),
    )
    health = await conn.healthcheck()
    assert health.provider == "tallyprime"
    assert health.reachable is False

    parsed = build_parser().parse_args(["sync-ledgers", "--client-id", "7", "--company", "Acme"])
    assert parsed.command == "sync-ledgers"
    assert parsed.client_id == 7
    assert parsed.company == "Acme"
