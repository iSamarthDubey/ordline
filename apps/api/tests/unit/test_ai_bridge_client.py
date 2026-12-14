"""Unit tests for the resilient HTTP bridge between `apps/api` and `apps/ai`."""

import json
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import pytest

from src.core.ai_client import AiServiceClient
from src.modules.accounting.api import DraftFromBankRowRequest, draft_voucher_from_bank_row
from src.modules.ingestion.engine import BankStatementRow


@pytest.mark.asyncio
async def test_ai_client_masks_pii_and_parses_classification() -> None:
    captured: list[dict] = []

    def _handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/v1/agents/classify-bank-row"
        body = json.loads(request.content.decode("utf-8"))
        captured.append(body)
        return httpx.Response(
            200,
            json={
                "tally_ledger": "Cloud Hosting Expenses",
                "voucher_type": "Payment",
                "gst_treatment": "ITC_18",
                "tds_section": "194C_CORP",
                "confidence": 0.91,
                "source_tier": "hybrid_rag",
                "needs_human_review": False,
                "reason": "Matched Client Memory chunk #12.",
                "rag_evidence_ids": [12],
            },
        )

    client = AiServiceClient(
        base_url="http://ai.local", transport=httpx.MockTransport(_handler)
    )
    res = await client.classify_bank_row(
        client_id=5,
        narration="NEFT ABCDE1234F AC 123456789012 AWS",
        amount=Decimal("11800.00"),
        is_debit=True,
        available_ledgers=["Cloud Hosting Expenses", "Suspense Account"],
        fallback_ledger="Suspense Account",
    )
    assert res is not None
    assert res.tally_ledger == "Cloud Hosting Expenses"
    assert res.source_tier == "hybrid_rag"
    assert "ABCDE1234F" not in captured[0]["narration"]
    assert "123456789012" not in captured[0]["narration"]


@pytest.mark.asyncio
async def test_ai_client_falls_back_gracefully_on_network_or_500_error() -> None:
    def _failing(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("AI service offline", request=request)

    client = AiServiceClient(
        base_url="http://ai.local", transport=httpx.MockTransport(_failing)
    )
    res = await client.classify_bank_row(
        client_id=1,
        narration="UPI SWIGGY",
        amount=Decimal("500.00"),
        is_debit=True,
        available_ledgers=[],
        fallback_ledger="Suspense Account",
    )
    assert res is None
    assert (
        await client.record_mapping_feedback(
            client_id=1,
            vendor_name="AWS",
            narration_pattern="AWS CLOUD",
            tally_ledger="Cloud Hosting Expenses",
        )
        is False
    )


@pytest.mark.asyncio
async def test_ai_client_sends_rag_feedback_payload() -> None:
    captured: list[dict] = []

    def _handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/v1/rag/feedback/mapping"
        captured.append(json.loads(request.content.decode("utf-8")))
        return httpx.Response(200, json={"ingested": 1, "skipped_duplicates": 0})

    client = AiServiceClient(
        base_url="http://ai.local", transport=httpx.MockTransport(_handler)
    )
    ok = await client.record_mapping_feedback(
        client_id=3,
        vendor_name="Rent Landlord",
        narration_pattern="NEFT ABCDE1234F OFFICE RENT",
        tally_ledger="Rent Expense",
    )
    assert ok is True
    assert captured[0]["tally_ledger"] == "Rent Expense"
    assert "ABCDE1234F" not in captured[0]["narration_pattern"]


@pytest.mark.asyncio
async def test_draft_from_bank_row_uses_ai_when_tier1_misses(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class _StubClientService:
        def __init__(self, _db: object) -> None:
            pass

        async def list_rules(self, _client_id: int) -> list:
            return []

        async def list_ledgers(self, _client_id: int) -> list:
            return [SimpleNamespace(ledger_name="Cloud Hosting Expenses")]

    captured_draft_kwargs: dict = {}

    class _StubAccountingService:
        def __init__(self, _db: object) -> None:
            pass

        async def create_draft(self, **kwargs: object) -> dict:
            captured_draft_kwargs.update(kwargs)
            return kwargs

    monkeypatch.setattr("src.modules.accounting.api.ClientService", _StubClientService)
    monkeypatch.setattr("src.modules.accounting.api.AccountingService", _StubAccountingService)

    def _ai_handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        assert body["available_ledgers"] == ["Cloud Hosting Expenses"]
        return httpx.Response(
            200,
            json={
                "tally_ledger": "Cloud Hosting Expenses",
                "voucher_type": "Payment",
                "gst_treatment": "ITC_18",
                "tds_section": "None",
                "confidence": 0.89,
                "source_tier": "hybrid_rag",
                "needs_human_review": False,
                "reason": "RAG match",
                "rag_evidence_ids": [7],
            },
        )

    req = DraftFromBankRowRequest(
        client_id=1,
        bank_ledger="HDFC Bank",
        row=BankStatementRow(
            row_no=1,
            txn_date=date(2026, 4, 5),
            narration="ACH AWS CLOUD SERVICES",
            debit=Decimal("11800.00"),
            credit=Decimal("0.00"),
            balance=Decimal("88200.00"),
        ),
    )
    await draft_voucher_from_bank_row(
        req,
        db=AsyncMock(),
        ai_client=AiServiceClient(
            base_url="http://ai.local", transport=httpx.MockTransport(_ai_handler)
        ),
    )
    assert captured_draft_kwargs["source_tier"] == "hybrid_rag"
    assert captured_draft_kwargs["confidence"] == 0.89
    assert captured_draft_kwargs["voucher"].lines[0].ledger_name == "Cloud Hosting Expenses"
