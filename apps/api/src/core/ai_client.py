"""Async HTTP client bridging `apps/api` to `apps/ai` classification & RAG feedback."""

import logging
from decimal import Decimal
from typing import Literal

import httpx
from fastapi import Request
from pydantic import BaseModel

from src.core.config import get_settings
from src.modules.ingestion.parsers import mask_sensitive_identifiers

logger = logging.getLogger(__name__)


class AiClassificationResult(BaseModel):
    tally_ledger: str
    voucher_type: Literal["Payment", "Receipt"]
    gst_treatment: str
    tds_section: str
    confidence: float
    source_tier: Literal["exact_rule", "hybrid_rag", "llm_fallback", "human_fallback"]
    needs_human_review: bool
    reason: str


class AiServiceClient:
    """Resilient client for `/api/v1/agents/*` and `/api/v1/rag/*` on `apps/ai`."""

    def __init__(
        self,
        *,
        base_url: str,
        timeout: float = 15.0,
        transport: httpx.AsyncBaseTransport | None = None,
        llm_headers: dict[str, str] | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._transport = transport
        self._llm_headers = llm_headers or {}

    async def classify_bank_row(
        self,
        *,
        client_id: int,
        narration: str,
        amount: Decimal,
        is_debit: bool,
        available_ledgers: list[str],
        fallback_ledger: str,
    ) -> AiClassificationResult | None:
        payload = {
            "client_id": client_id,
            "narration": mask_sensitive_identifiers(narration),
            "amount": f"{amount:.2f}",
            "is_debit": is_debit,
            "available_ledgers": available_ledgers,
            "tier1_rules": [],
            "fallback_ledger": fallback_ledger,
        }
        try:
            async with httpx.AsyncClient(
                base_url=self.base_url, timeout=self.timeout, transport=self._transport
            ) as client:
                resp = await client.post(
                    "/api/v1/agents/classify-bank-row",
                    json=payload,
                    headers=self._llm_headers,
                )
                resp.raise_for_status()
                return AiClassificationResult.model_validate(resp.json())
        except Exception as exc:  # noqa: BLE001
            logger.warning("AI classification fallback (%s): %s", type(exc).__name__, exc)
            return None

    async def record_mapping_feedback(
        self,
        *,
        client_id: int,
        vendor_name: str,
        narration_pattern: str,
        tally_ledger: str,
        gst_treatment: str = "None",
        tds_section: str = "None",
    ) -> bool:
        payload = {
            "client_id": client_id,
            "vendor_name": vendor_name[:200],
            "narration_pattern": mask_sensitive_identifiers(narration_pattern)[:400],
            "tally_ledger": tally_ledger[:200],
            "gst_treatment": gst_treatment[:120],
            "tds_section": tds_section[:40],
        }
        try:
            async with httpx.AsyncClient(
                base_url=self.base_url, timeout=self.timeout, transport=self._transport
            ) as client:
                resp = await client.post("/api/v1/rag/feedback/mapping", json=payload)
                resp.raise_for_status()
                return True
        except Exception as exc:  # noqa: BLE001
            logger.warning("AI feedback sync skipped (%s): %s", type(exc).__name__, exc)
            return False

    async def ocr_images(
        self,
        *,
        images: list[str],
        document_hint: str = "invoice",
    ) -> str:
        """Send rendered PDF page images or invoice photos to `apps/ai` Vision OCR."""
        payload = {"images": images, "document_hint": document_hint}
        async with httpx.AsyncClient(
            base_url=self.base_url,
            timeout=max(self.timeout, 45.0),
            transport=self._transport,
        ) as client:
            resp = await client.post(
                "/api/v1/agents/ocr-images",
                json=payload,
                headers=self._llm_headers,
            )
            if resp.status_code >= 400:
                detail = ""
                try:
                    detail = str(resp.json().get("detail") or "")
                except Exception:  # noqa: BLE001
                    detail = resp.text
                raise ValueError(detail or f"Vision OCR failed ({resp.status_code}).")
            return str(resp.json().get("extracted_text") or "").strip()

    async def parse_bank_text(self, *, masked_text: str) -> dict[str, object]:
        """Parse masked bank statement PDF text into verified-ready CSV rows via `apps/ai`."""
        async with httpx.AsyncClient(
            base_url=self.base_url,
            timeout=max(self.timeout, 45.0),
            transport=self._transport,
        ) as client:
            resp = await client.post(
                "/api/v1/agents/parse-bank-text",
                json={"masked_text": masked_text},
                headers=self._llm_headers,
            )
            if resp.status_code >= 400:
                detail = ""
                try:
                    detail = str(resp.json().get("detail") or "")
                except Exception:  # noqa: BLE001
                    detail = resp.text
                raise ValueError(detail or f"Bank PDF parser failed ({resp.status_code}).")
            return dict(resp.json())


_FORWARDED_LLM_HEADERS = ("X-LLM-API-Key", "X-LLM-Base-URL", "X-LLM-Model")


def get_ai_client(request: Request) -> AiServiceClient:
    """FastAPI dependency providing the configured `AiServiceClient`."""
    llm_headers = {
        name: value.strip()
        for name in _FORWARDED_LLM_HEADERS
        if (value := request.headers.get(name)) and value.strip()
    }
    return AiServiceClient(base_url=get_settings().AI_SERVICE_URL, llm_headers=llm_headers)
