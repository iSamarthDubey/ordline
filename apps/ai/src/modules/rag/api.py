"""Thin HTTP interface for the 7-stage Hybrid RAG pipeline."""

import logging
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings, get_settings
from src.core.db import get_db
from src.modules.rag.chunker import chunk_markdown_document
from src.modules.rag.protocols import RagChunkInput, RagScope, RagSearchResult
from src.modules.rag.providers import ProviderError, build_rag_providers
from src.modules.rag.service import HybridRagService, RagIngestSummary

router = APIRouter(prefix="/rag", tags=["Hybrid RAG"])
logger = logging.getLogger(__name__)


class _StrictDTO(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class IngestChunksRequest(_StrictDTO):
    chunks: list[RagChunkInput] = Field(min_length=1, max_length=200)


class IngestMarkdownRequest(_StrictDTO):
    source_name: str = Field(min_length=1, max_length=255)
    act_name: str = Field(min_length=1, max_length=120)
    markdown_text: str = Field(min_length=1)
    max_chars: int = Field(default=1200, ge=200, le=4000)


class MappingFeedbackRequest(_StrictDTO):
    client_id: int = Field(gt=0)
    vendor_name: str = Field(min_length=1, max_length=200)
    narration_pattern: str = Field(min_length=1, max_length=400)
    tally_ledger: str = Field(min_length=1, max_length=200)
    gst_treatment: str = Field(min_length=1, max_length=120)
    tds_section: str = Field(default="None", min_length=1, max_length=40)
    notes: str | None = Field(default=None, max_length=500)


class RagSearchRequest(_StrictDTO):
    query: str = Field(min_length=1, max_length=500)
    client_id: int | None = Field(default=None, gt=0)
    scopes: list[RagScope] = Field(default_factory=lambda: ["client_memory", "statutory_law"])
    top_k: int = Field(default=5, ge=1, le=20)
    candidate_pool: int = Field(default=25, ge=5, le=100)


class RagAskResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    answer: str
    grounded_via_llm: bool
    search: RagSearchResult


def _rag_service(
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> HybridRagService:
    try:
        embedder, reranker = build_rag_providers(settings)
    except ProviderError as err:
        raise HTTPException(status_code=503, detail=str(err)) from err
    return HybridRagService(
        db,
        embedder,
        reranker,
        min_confidence=settings.RAG_MIN_CONFIDENCE,
        rerank_top_n=settings.RERANKER_TOP_N,
    )


@router.post("/ingest", response_model=RagIngestSummary)
async def ingest_chunks(
    body: IngestChunksRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
) -> RagIngestSummary:
    try:
        return await service.ingest(body.chunks)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    except ProviderError as err:
        raise HTTPException(status_code=503, detail=str(err)) from err


@router.post("/ingest/markdown", response_model=RagIngestSummary)
async def ingest_statutory_markdown(
    body: IngestMarkdownRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
) -> RagIngestSummary:
    try:
        chunks = chunk_markdown_document(
            source_name=body.source_name,
            markdown_text=body.markdown_text,
            act_name=body.act_name,
            max_chars=body.max_chars,
        )
        return await service.ingest(chunks)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    except ProviderError as err:
        raise HTTPException(status_code=503, detail=str(err)) from err


@router.post("/feedback/mapping", response_model=RagIngestSummary)
async def record_mapping_feedback(
    body: MappingFeedbackRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
) -> RagIngestSummary:
    try:
        return await service.record_client_mapping_feedback(
            client_id=body.client_id,
            vendor_name=body.vendor_name,
            narration_pattern=body.narration_pattern,
            tally_ledger=body.tally_ledger,
            gst_treatment=body.gst_treatment,
            tds_section=body.tds_section,
            notes=body.notes,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    except ProviderError as err:
        raise HTTPException(status_code=503, detail=str(err)) from err


@router.post("/search", response_model=RagSearchResult)
async def search_rag(
    body: RagSearchRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
) -> RagSearchResult:
    try:
        return await service.search(
            body.query,
            client_id=body.client_id,
            scopes=body.scopes,
            top_k=body.top_k,
            candidate_pool=body.candidate_pool,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err


@router.post("/ask", response_model=RagAskResponse)
async def ask_rag(
    body: RagSearchRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> RagAskResponse:
    """Answer an accounting/statutory query strictly grounded on Hybrid RAG evidence."""
    try:
        search_result = await service.search(
            body.query,
            client_id=body.client_id,
            scopes=body.scopes,
            top_k=body.top_k,
            candidate_pool=body.candidate_pool,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    if not search_result.candidates:
        return RagAskResponse(
            answer=(
                "No matching statutory provisions or client memory records found for this query."
            ),
            grounded_via_llm=False,
            search=search_result,
        )

    evidence_block = "\n\n".join(
        f"[{idx + 1}] {c.source_name} ({c.scope}): {c.content}"
        for idx, c in enumerate(search_result.candidates)
    )

    if settings.LLM_API_KEY:
        try:
            url = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
            async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
                resp = await client.post(
                    url,
                    headers={"Authorization": f"Bearer {settings.LLM_API_KEY}"},
                    json={
                        "model": settings.LLM_MODEL,
                        "temperature": settings.LLM_TEMPERATURE,
                        "messages": [
                            {
                                "role": "system",
                                "content": (
                                    "You are a Chartered Accountant compliance assistant. Answer "
                                    "strictly from the numbered evidence below and cite [1], [2]."
                                ),
                            },
                            {
                                "role": "user",
                                "content": f"Question: {body.query}\n\nEvidence:\n{evidence_block}",
                            },
                        ],
                    },
                )
                resp.raise_for_status()
                content = resp.json()["choices"][0]["message"]["content"].strip()
                if content:
                    return RagAskResponse(
                        answer=content,
                        grounded_via_llm=True,
                        search=search_result,
                    )
        except Exception as exc:
            logger.warning(
                "RAG /ask LLM synthesis failed (%s); returning grounded evidence.",
                type(exc).__name__,
            )

    fallback_lines = [
        f"{idx + 1}. **{c.source_name}** (`{c.scope}`)\n{c.content}"
        for idx, c in enumerate(search_result.candidates)
    ]
    return RagAskResponse(
        answer="\n\n".join(fallback_lines),
        grounded_via_llm=False,
        search=search_result,
    )
