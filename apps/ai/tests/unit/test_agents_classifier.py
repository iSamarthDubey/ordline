"""Unit tests for the 3-tier VoucherClassifierAgent and OpenAICompatibleClassifier."""

import json
from decimal import Decimal
from typing import Literal

import httpx
import pytest

from src.main import app
from src.modules.agents.classifier import (
    ClassificationRequest,
    LLMClassificationSuggestion,
    OpenAICompatibleClassifier,
    Tier1RuleInput,
    VoucherClassifierAgent,
)
from src.modules.rag.protocols import RagCandidate, RagSearchResult


class _StubRag:
    def __init__(self, result: RagSearchResult) -> None:
        self._result = result
        self.calls: int = 0

    async def search(
        self,
        query: str,
        *,
        client_id: int | None = None,
        scopes: tuple[str, ...] = ("client_memory", "statutory_law"),
        top_k: int = 5,
    ) -> RagSearchResult:
        self.calls += 1
        return self._result


class _StubLLM:
    def __init__(self, suggestion: LLMClassificationSuggestion) -> None:
        self._suggestion = suggestion
        self.last_masked_narration: str | None = None

    async def classify(
        self,
        *,
        masked_narration: str,
        amount: Decimal,
        voucher_type: Literal["Payment", "Receipt"],
        available_ledgers: tuple[str, ...],
        rag_candidates: tuple[RagCandidate, ...],
    ) -> LLMClassificationSuggestion:
        self.last_masked_narration = masked_narration
        return self._suggestion


def _empty_rag() -> _StubRag:
    return _StubRag(
        RagSearchResult(
            normalized_query="test",
            candidates=(),
            needs_human_review=True,
            max_score=0.0,
        )
    )


@pytest.mark.asyncio
async def test_tier1_exact_rule_bypasses_rag_and_llm() -> None:
    rag = _empty_rag()
    llm = _StubLLM(
        LLMClassificationSuggestion(
            tally_ledger="Office Expenses",
            confidence=0.9,
            reason="Should not run",
        )
    )
    agent = VoucherClassifierAgent(rag=rag, llm=llm)
    decision = await agent.classify(
        ClassificationRequest(
            client_id=1,
            narration="ACH DEBIT AWS CLOUD SERVICES MUMBAI",
            amount=Decimal("11800.00"),
            is_debit=True,
            available_ledgers=("Cloud Hosting Expenses", "Office Expenses"),
            tier1_rules=(
                Tier1RuleInput(
                    match_token="AWS CLOUD",
                    ledger_name="Cloud Hosting Expenses",
                    gst_treatment="ITC_18",
                    tds_section="194C_CORP",
                ),
            ),
        )
    )
    assert decision.source_tier == "exact_rule"
    assert decision.tally_ledger == "Cloud Hosting Expenses"
    assert decision.voucher_type == "Payment"
    assert decision.needs_human_review is False
    assert rag.calls == 0
    assert llm.last_masked_narration is None


@pytest.mark.asyncio
async def test_tier2_hybrid_rag_direct_resolution() -> None:
    rag = _StubRag(
        RagSearchResult(
            normalized_query="zoho renewal",
            candidates=(
                RagCandidate(
                    chunk_id=42,
                    scope="client_memory",
                    source_name="vendor_map_fy26",
                    content="ZOHO -> Software Subscriptions",
                    rrf_score=0.03,
                    rerank_score=0.91,
                    metadata={
                        "tally_ledger": "Software Subscriptions",
                        "gst_treatment": "ITC_18",
                        "tds_section": "None",
                    },
                ),
            ),
            needs_human_review=False,
            max_score=0.91,
        )
    )
    agent = VoucherClassifierAgent(rag=rag, llm=None)
    decision = await agent.classify(
        ClassificationRequest(
            client_id=1,
            narration="UPI ZOHO CORP ANNUAL",
            amount=Decimal("4500.00"),
            is_debit=True,
            available_ledgers=("Software Subscriptions", "Suspense Account"),
        )
    )
    assert decision.source_tier == "hybrid_rag"
    assert decision.tally_ledger == "Software Subscriptions"
    assert decision.rag_evidence_ids == (42,)
    assert decision.needs_human_review is False


@pytest.mark.asyncio
async def test_tier3_llm_masks_pii_and_blocks_hallucinated_ledger() -> None:
    rag = _empty_rag()
    hallucinating_llm = _StubLLM(
        LLMClassificationSuggestion(
            tally_ledger="Invented Crypto Ledger",
            gst_treatment="ITC_18",
            tds_section="None",
            confidence=0.95,
            reason="Guess",
        )
    )
    agent = VoucherClassifierAgent(rag=rag, llm=hallucinating_llm)
    blocked = await agent.classify(
        ClassificationRequest(
            client_id=1,
            narration="NEFT ABCDE1234F AC 123456789012 LEGAL FEE",
            amount=Decimal("15000.00"),
            is_debit=True,
            available_ledgers=("Legal & Professional Fees", "Suspense Account"),
        )
    )
    assert hallucinating_llm.last_masked_narration is not None
    assert "ABCDE1234F" not in hallucinating_llm.last_masked_narration
    assert "123456789012" not in hallucinating_llm.last_masked_narration
    assert blocked.source_tier == "human_fallback"
    assert blocked.tally_ledger == "Suspense Account"
    assert blocked.needs_human_review is True

    valid_llm = _StubLLM(
        LLMClassificationSuggestion(
            tally_ledger="Legal & Professional Fees",
            gst_treatment="ITC_18",
            tds_section="194J_PROF",
            confidence=0.86,
            reason="Matched legal fee narration.",
        )
    )
    agent_ok = VoucherClassifierAgent(rag=rag, llm=valid_llm)
    accepted = await agent_ok.classify(
        ClassificationRequest(
            client_id=1,
            narration="NEFT COUNSEL RETAINER",
            amount=Decimal("15000.00"),
            is_debit=True,
            available_ledgers=("Legal & Professional Fees", "Suspense Account"),
        )
    )
    assert accepted.source_tier == "llm_fallback"
    assert accepted.tally_ledger == "Legal & Professional Fees"
    assert accepted.tds_section == "194J_PROF"
    assert accepted.needs_human_review is False


@pytest.mark.asyncio
async def test_tier3_no_llm_routes_to_human_fallback() -> None:
    agent = VoucherClassifierAgent(rag=_empty_rag(), llm=None)
    decision = await agent.classify(
        ClassificationRequest(
            client_id=2,
            narration="NEFT UNKNOWN RECEIPT",
            amount=Decimal("500.00"),
            is_debit=False,
        )
    )
    assert decision.source_tier == "human_fallback"
    assert decision.voucher_type == "Receipt"
    assert decision.tally_ledger == "Suspense Account"
    assert decision.needs_human_review is True


@pytest.mark.asyncio
async def test_openai_compatible_classifier_parses_json_response() -> None:
    def _handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/v1/chat/completions"
        payload = {
            "choices": [
                {
                    "message": {
                        "content": json.dumps(
                            {
                                "tally_ledger": "Rent Expense",
                                "gst_treatment": "None",
                                "tds_section": "194I_LAND",
                                "confidence": 0.92,
                                "reason": "Monthly office lease.",
                            }
                        )
                    }
                }
            ]
        }
        return httpx.Response(200, json=payload)

    client = OpenAICompatibleClassifier(
        base_url="http://localhost:11434/v1",
        api_key="",
        model="qwen2.5:14b",
        transport=httpx.MockTransport(_handler),
    )
    out = await client.classify(
        masked_narration="NEFT OFFICE LEASE",
        amount=Decimal("55000.00"),
        voucher_type="Payment",
        available_ledgers=("Rent Expense", "Suspense Account"),
        rag_candidates=(),
    )
    assert out.tally_ledger == "Rent Expense"
    assert out.tds_section == "194I_LAND"
    assert "/api/v1/agents/classify-bank-row" in app.openapi()["paths"]


def test_ocr_images_endpoint(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient

    from src.main import app
    from src.modules.agents import api as agents_api

    class _FakeResp:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, object]:
            return {
                "choices": [
                    {
                        "message": {
                            "content": "Supplier: Acme Corp\nInvoice No: INV-99\nTotal: 1180.00"
                        }
                    }
                ]
            }

    class _FakeClient:
        def __init__(self, **_kwargs: object) -> None:
            pass

        async def __aenter__(self) -> "_FakeClient":
            return self

        async def __aexit__(self, *_args: object) -> None:
            return None

        async def post(self, _url: str, **_kwargs: object) -> _FakeResp:
            return _FakeResp()

    monkeypatch.setattr(agents_api.httpx, "AsyncClient", _FakeClient)
    client = TestClient(app)
    no_key = client.post(
        "/api/v1/agents/ocr-images", json={"images": ["data:image/png;base64,AA=="]}
    )
    assert no_key.status_code == 422

    bad_uri = client.post(
        "/api/v1/agents/ocr-images",
        headers={"X-LLM-API-Key": "sk-test"},
        json={"images": ["https://example.com/a.png"]},
    )
    assert bad_uri.status_code == 422

    ok = client.post(
        "/api/v1/agents/ocr-images",
        headers={"X-LLM-API-Key": "sk-test", "X-LLM-Model": "gpt-4o-mini"},
        json={"images": ["data:image/png;base64,AA=="]},
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["pages_processed"] == 1
    assert "INV-99" in ok.json()["extracted_text"]
