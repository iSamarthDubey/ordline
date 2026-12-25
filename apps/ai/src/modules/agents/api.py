"""Thin HTTP interface for the 3-Tier Voucher Classifier Agent."""

from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings, get_settings, resolve_llm_config
from src.core.db import get_db
from src.modules.agents.classifier import (
    ClassificationDecision,
    ClassificationRequest,
    OpenAICompatibleClassifier,
    VoucherClassifierAgent,
)
from src.modules.rag.providers import build_rag_providers
from src.modules.rag.service import HybridRagService

router = APIRouter(prefix="/agents", tags=["CA Agents"])


def _classifier_agent(
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    x_llm_api_key: Annotated[str | None, Header()] = None,
    x_llm_base_url: Annotated[str | None, Header()] = None,
    x_llm_model: Annotated[str | None, Header()] = None,
) -> VoucherClassifierAgent:
    try:
        embedder, reranker = build_rag_providers(settings)
        llm_cfg = resolve_llm_config(
            settings,
            api_key_override=x_llm_api_key,
            base_url_override=x_llm_base_url,
            model_override=x_llm_model,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    except Exception as err:
        raise HTTPException(status_code=503, detail=str(err)) from err
    rag = HybridRagService(
        db,
        embedder,
        reranker,
        min_confidence=settings.RAG_MIN_CONFIDENCE,
        rerank_top_n=settings.RERANKER_TOP_N,
    )
    llm = (
        OpenAICompatibleClassifier(
            base_url=llm_cfg.base_url,
            api_key=llm_cfg.api_key,
            model=llm_cfg.model,
            timeout=settings.LLM_TIMEOUT_SECONDS,
        )
        if llm_cfg.enabled
        else None
    )
    return VoucherClassifierAgent(
        rag,
        llm,
        rag_direct_threshold=settings.CLASSIFIER_RAG_DIRECT_THRESHOLD,
        review_threshold=settings.CLASSIFIER_REVIEW_THRESHOLD,
    )


@router.post("/classify-bank-row", response_model=ClassificationDecision)
async def classify_bank_row(
    body: ClassificationRequest,
    agent: Annotated[VoucherClassifierAgent, Depends(_classifier_agent)],
) -> ClassificationDecision:
    try:
        return await agent.classify(body)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


class LlmModelsResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    base_url: str
    models: list[str]


@router.get("/models", response_model=LlmModelsResponse)
async def list_llm_models(
    settings: Annotated[Settings, Depends(get_settings)],
    x_llm_api_key: Annotated[str | None, Header()] = None,
    x_llm_base_url: Annotated[str | None, Header()] = None,
) -> LlmModelsResponse:
    """Fetch live available model IDs from the configured OpenAI-compatible provider."""
    try:
        llm_cfg = resolve_llm_config(
            settings,
            api_key_override=x_llm_api_key,
            base_url_override=x_llm_base_url,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    if not llm_cfg.enabled:
        raise HTTPException(status_code=422, detail="API key is required for this provider.")

    url = f"{llm_cfg.base_url.rstrip('/')}/models"
    headers = {"Authorization": f"Bearer {llm_cfg.api_key}"} if llm_cfg.api_key else {}
    try:
        async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
            resp = await client.get(url, headers=headers)
            resp.raise_for_status()
            payload = resp.json()
    except httpx.HTTPStatusError as err:
        raise HTTPException(
            status_code=err.response.status_code,
            detail=f"Provider rejected request ({err.response.status_code}).",
        ) from err
    except httpx.HTTPError as err:
        raise HTTPException(status_code=502, detail=f"Provider unreachable: {err}") from err

    raw_items = payload.get("data", []) if isinstance(payload, dict) else []
    model_ids = sorted(
        {
            str(item["id"]).strip()
            for item in raw_items
            if isinstance(item, dict) and item.get("id")
        }
    )
    return LlmModelsResponse(base_url=llm_cfg.base_url, models=model_ids)


class OcrImagesRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    images: list[str] = Field(min_length=1, max_length=5)
    document_hint: str = Field(default="invoice", min_length=1, max_length=40)


class OcrImagesResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    extracted_text: str
    pages_processed: int


@router.post("/ocr-images", response_model=OcrImagesResponse)
async def ocr_images(
    body: OcrImagesRequest,
    settings: Annotated[Settings, Depends(get_settings)],
    x_llm_api_key: Annotated[str | None, Header()] = None,
    x_llm_base_url: Annotated[str | None, Header()] = None,
    x_llm_model: Annotated[str | None, Header()] = None,
) -> OcrImagesResponse:
    """Transcribe text from scanned PDF pages or invoice images using a Vision LLM."""
    try:
        llm_cfg = resolve_llm_config(
            settings,
            api_key_override=x_llm_api_key,
            base_url_override=x_llm_base_url,
            model_override=x_llm_model,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    if not llm_cfg.enabled:
        raise HTTPException(
            status_code=422,
            detail="Scanned PDF/image OCR requires an AI provider configured in Settings.",
        )

    for img in body.images:
        if not img.startswith("data:image/"):
            raise HTTPException(
                status_code=422, detail="Each image must be a base64 data:image/* URI."
            )

    content_parts: list[dict[str, object]] = [
        {
            "type": "text",
            "text": (
                f"Transcribe all readable text from this {body.document_hint} accurately. "
                "Include Supplier Name, Supplier GSTIN, Invoice No, Invoice Date, Taxable Value, "
                "IGST, CGST, SGST, Total Invoice Value, and line items verbatim as plain text. "
                "Do not invent missing numbers or add markdown commentary."
            ),
        },
        *[
            {"type": "image_url", "image_url": {"url": img_uri}}
            for img_uri in body.images
        ],
    ]

    url = f"{llm_cfg.base_url.rstrip('/')}/chat/completions"
    headers = {"Authorization": f"Bearer {llm_cfg.api_key}"} if llm_cfg.api_key else {}
    try:
        async with httpx.AsyncClient(timeout=max(settings.LLM_TIMEOUT_SECONDS, 45.0)) as client:
            resp = await client.post(
                url,
                headers=headers,
                json={
                    "model": llm_cfg.model,
                    "temperature": 0.0,
                    "messages": [{"role": "user", "content": content_parts}],
                },
            )
            resp.raise_for_status()
            raw_text = resp.json()["choices"][0]["message"].get("content")
            extracted = str(raw_text or "").strip()
    except httpx.HTTPStatusError as err:
        raise HTTPException(
            status_code=502,
            detail=f"Vision OCR provider rejected request ({err.response.status_code}).",
        ) from err
    except httpx.HTTPError as err:
        raise HTTPException(status_code=502, detail=f"Vision OCR unreachable: {err}") from err

    if not extracted:
        raise HTTPException(status_code=422, detail="Vision OCR returned empty text.")
    return OcrImagesResponse(extracted_text=extracted, pages_processed=len(body.images))
