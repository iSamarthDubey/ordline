"""Thin HTTP interface for the 7-stage Hybrid RAG pipeline."""

import json
import logging
import re
from collections.abc import AsyncIterator
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import Settings, get_settings, resolve_llm_config
from src.core.db import get_db
from src.core.pii import mask_sensitive_identifiers
from src.modules.rag.chunker import chunk_markdown_document
from src.modules.rag.models import RagKnowledgeChunk
from src.modules.rag.packs import sync_all_latest_packs, sync_pack_from_url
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
    # Accepted for compatibility with the Core API knowledge-version registry.
    # Stored in chunk metadata; does not change the pack-based retrieval model.
    knowledge_document_version_id: int | None = Field(default=None, gt=0)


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


class ChatTurnDTO(_StrictDTO):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=4000)


class RagAskRequest(RagSearchRequest):
    history: list[ChatTurnDTO] = Field(default_factory=list, max_length=12)


class RagAskResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    answer: str
    grounded_via_llm: bool
    search: RagSearchResult


class KnowledgePackSyncRequest(_StrictDTO):
    release_url: str | None = Field(default=None, min_length=8, max_length=500)


class KnowledgePackStatusResponse(BaseModel):
    model_config = ConfigDict(frozen=True)

    active_chunks: int
    pack_versions: list[str]
    pack_repo: str
    auto_sync_enabled: bool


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
        if body.knowledge_document_version_id is not None:
            for chunk in chunks:
                chunk.metadata["knowledge_document_version_id"] = (
                    body.knowledge_document_version_id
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


def _has_valid_citations(answer: str, evidence_count: int) -> bool:
    if not answer.strip() or evidence_count <= 0:
        return False
    citations = re.findall(r"\[(\d+)\]", answer)
    if not citations:
        return False
    return all(1 <= int(number) <= evidence_count for number in citations)


async def _build_ask_messages(
    db: AsyncSession,
    body: RagAskRequest,
    search_result: RagSearchResult,
) -> list[dict[str, str]]:
    masked_question = mask_sensitive_identifiers(body.query)
    if search_result.candidates:
        evidence_block = "\n\n".join(
            f"[{idx + 1}] {c.source_name} ({c.scope}): {c.content}"
            for idx, c in enumerate(search_result.candidates)
        )
        system_prompt = (
            "You are Ordline AI, a Chartered Accountant compliance assistant. "
            "Answer clearly in plain human-readable prose using the numbered "
            "statutory/client evidence below and cite [1], [2]. Do not copy raw "
            "internal snake_case tags (like motor_vehicle) and keep any table compact. "
            "Never invent legal provisions, dates, or citations."
        )
        user_prompt = f"Question: {masked_question}\n\nEvidence:\n{evidence_block}"
    else:
        acts_stmt = (
            select(RagKnowledgeChunk.metadata_json["act"].astext)
            .where(
                RagKnowledgeChunk.scope == "statutory_law",
                RagKnowledgeChunk.is_active.is_(True),
            )
            .distinct()
        )
        installed_acts = sorted(
            {str(a) for a in (await db.execute(acts_stmt)).scalars().all() if a}
        )
        acts_summary = ", ".join(installed_acts) if installed_acts else "none synced yet"
        system_prompt = (
            "You are Ordline AI, a Chartered Accountant compliance assistant for Indian "
            "GST, TDS, Income Tax (Form 3CD/AIS), and Tally accounting. "
            f"Installed knowledge bases: {acts_summary}. "
            "For general or meta questions, answer helpfully and concisely without "
            "inventing statutory section numbers not in evidence."
        )
        user_prompt = masked_question
    messages_payload = [{"role": "system", "content": system_prompt}]
    for turn in body.history[-6:]:
        messages_payload.append({"role": turn.role, "content": turn.content})
    messages_payload.append({"role": "user", "content": user_prompt})
    return messages_payload


def _format_evidence_fallback(search_result: RagSearchResult) -> str:
    if not search_result.candidates:
        return "No matching statutory provisions or client memory records found for this query."
    fallback_lines = [
        f"{idx + 1}. **{c.source_name}** (`{c.scope}`)\n{c.content}"
        for idx, c in enumerate(search_result.candidates)
    ]
    return "\n\n".join(fallback_lines)


def _sse_event(event: str, data: object) -> str:
    payload = data if isinstance(data, str) else json.dumps(data)
    return f"event: {event}\ndata: {payload}\n\n"


@router.post("/ask", response_model=RagAskResponse)
async def ask_rag(
    body: RagAskRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    x_llm_api_key: Annotated[str | None, Header()] = None,
    x_llm_base_url: Annotated[str | None, Header()] = None,
    x_llm_model: Annotated[str | None, Header()] = None,
) -> RagAskResponse:
    """Answer an accounting/statutory query with Hybrid RAG evidence + conversational LLM."""
    try:
        llm = resolve_llm_config(
            settings,
            api_key_override=x_llm_api_key,
            base_url_override=x_llm_base_url,
            model_override=x_llm_model,
        )
        search_result = await service.search(
            body.query,
            client_id=body.client_id,
            scopes=body.scopes,
            top_k=body.top_k,
            candidate_pool=body.candidate_pool,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    if llm.enabled:
        try:
            messages_payload = await _build_ask_messages(db, body, search_result)
            url = f"{llm.base_url.rstrip('/')}/chat/completions"
            headers = {"Authorization": f"Bearer {llm.api_key}"} if llm.api_key else {}
            async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
                resp = await client.post(
                    url,
                    headers=headers,
                    json={
                        "model": llm.model,
                        "temperature": settings.LLM_TEMPERATURE,
                        "messages": messages_payload,
                    },
                )
                resp.raise_for_status()
                raw_content = resp.json()["choices"][0]["message"].get("content")
                content = str(raw_content or "").strip()
                if content and (
                    not search_result.candidates
                    or _has_valid_citations(content, len(search_result.candidates))
                ):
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

    return RagAskResponse(
        answer=_format_evidence_fallback(search_result),
        grounded_via_llm=False,
        search=search_result,
    )


@router.post("/ask/stream")
async def ask_rag_stream(
    body: RagAskRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    x_llm_api_key: Annotated[str | None, Header()] = None,
    x_llm_base_url: Annotated[str | None, Header()] = None,
    x_llm_model: Annotated[str | None, Header()] = None,
) -> StreamingResponse:
    """Stream Hybrid RAG evidence followed by token-by-token SSE deltas."""
    try:
        llm = resolve_llm_config(
            settings,
            api_key_override=x_llm_api_key,
            base_url_override=x_llm_base_url,
            model_override=x_llm_model,
        )
        search_result = await service.search(
            body.query,
            client_id=body.client_id,
            scopes=body.scopes,
            top_k=body.top_k,
            candidate_pool=body.candidate_pool,
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    messages_payload = await _build_ask_messages(db, body, search_result) if llm.enabled else []

    async def _event_stream() -> AsyncIterator[str]:
        yield _sse_event("evidence", search_result.model_dump(mode="json"))

        emitted_tokens = False
        if llm.enabled:
            url = f"{llm.base_url.rstrip('/')}/chat/completions"
            headers = {"Authorization": f"Bearer {llm.api_key}"} if llm.api_key else {}
            try:
                async with httpx.AsyncClient(
                    timeout=max(settings.LLM_TIMEOUT_SECONDS, 45.0)
                ) as client:
                    async with client.stream(
                        "POST",
                        url,
                        headers=headers,
                        json={
                            "model": llm.model,
                            "temperature": settings.LLM_TEMPERATURE,
                            "stream": True,
                            "messages": messages_payload,
                        },
                    ) as resp:
                        resp.raise_for_status()
                        async for line in resp.aiter_lines():
                            if not line.startswith("data:"):
                                continue
                            raw = line[5:].strip()
                            if not raw or raw == "[DONE]":
                                continue
                            chunk = json.loads(raw)
                            choices = chunk.get("choices") or []
                            if not choices:
                                continue
                            delta = choices[0].get("delta") or {}
                            token = delta.get("content")
                            if isinstance(token, str) and token:
                                emitted_tokens = True
                                yield _sse_event("delta", {"token": token})
                if emitted_tokens:
                    yield _sse_event("done", {"grounded_via_llm": True})
                    return
            except Exception as exc:
                logger.warning(
                    "RAG /ask/stream LLM synthesis failed (%s); streaming fallback evidence.",
                    type(exc).__name__,
                )

        if not emitted_tokens:
            yield _sse_event("delta", {"token": _format_evidence_fallback(search_result)})
        yield _sse_event("done", {"grounded_via_llm": False})

    return StreamingResponse(
        _event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/packs/status", response_model=KnowledgePackStatusResponse)
async def get_knowledge_pack_status(
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> KnowledgePackStatusResponse:
    """Report active statutory knowledge chunks and installed pack versions."""
    count_stmt = select(func.count()).where(
        RagKnowledgeChunk.scope == "statutory_law",
        RagKnowledgeChunk.is_active.is_(True),
    )
    active_chunks = int((await db.execute(count_stmt)).scalar_one() or 0)
    versions_stmt = (
        select(RagKnowledgeChunk.pack_version)
        .where(
            RagKnowledgeChunk.scope == "statutory_law",
            RagKnowledgeChunk.is_active.is_(True),
            RagKnowledgeChunk.pack_version.is_not(None),
        )
        .distinct()
        .order_by(RagKnowledgeChunk.pack_version)
    )
    pack_versions = [str(v) for v in (await db.execute(versions_stmt)).scalars().all() if v]
    return KnowledgePackStatusResponse(
        active_chunks=active_chunks,
        pack_versions=pack_versions,
        pack_repo=settings.KNOWLEDGE_PACK_REPO,
        auto_sync_enabled=settings.KNOWLEDGE_PACK_AUTO_SYNC,
    )


@router.post("/packs/sync", response_model=RagIngestSummary)
async def sync_knowledge_pack(
    body: KnowledgePackSyncRequest,
    service: Annotated[HybridRagService, Depends(_rag_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> RagIngestSummary:
    """Download, verify, and idempotently sync pre-embedded Knowledge Pack releases."""
    try:
        if body.release_url:
            target_url = body.release_url.strip()
            if not target_url.startswith(("http://", "https://")):
                raise HTTPException(status_code=422, detail="release_url must be http(s).")
            return await sync_pack_from_url(service, target_url)

        pack_ids = tuple(p.strip() for p in settings.KNOWLEDGE_PACK_IDS.split(",") if p.strip())
        summaries = await sync_all_latest_packs(
            service, settings.KNOWLEDGE_PACK_REPO, pack_ids, force=True
        )
        if not summaries:
            raise ValueError(
                f"No published Knowledge Packs found in {settings.KNOWLEDGE_PACK_REPO!r}."
            )
        return RagIngestSummary(
            submitted=sum(s.submitted for s in summaries),
            unique_processed=sum(s.unique_processed for s in summaries),
            scope_keys=tuple(sorted({k for s in summaries for k in s.scope_keys})),
            deactivated=sum(s.deactivated for s in summaries),
        )
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err
    except httpx.HTTPError as err:
        raise HTTPException(status_code=502, detail=f"Pack download failed: {err}") from err
    except ProviderError as err:
        raise HTTPException(status_code=503, detail=str(err)) from err
