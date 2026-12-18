"""Thin HTTP interface for the 3-Tier Voucher Classifier Agent."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings, get_settings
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
) -> VoucherClassifierAgent:
    try:
        embedder, reranker = build_rag_providers(settings)
    except Exception as err:
        raise HTTPException(status_code=503, detail=str(err)) from err
    rag = HybridRagService(
        db,
        embedder,
        reranker,
        min_confidence=settings.RAG_MIN_CONFIDENCE,
        rerank_top_n=settings.RERANKER_TOP_N,
    )
    has_local_llm = "127.0.0.1" in settings.LLM_BASE_URL or "localhost" in settings.LLM_BASE_URL
    llm = (
        OpenAICompatibleClassifier(
            base_url=settings.LLM_BASE_URL,
            api_key=settings.LLM_API_KEY,
            model=settings.LLM_MODEL,
            timeout=settings.LLM_TIMEOUT_SECONDS,
        )
        if (settings.LLM_API_KEY or has_local_llm)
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
