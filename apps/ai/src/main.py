"""FastAPI entrypoint for the isolated AI, Hybrid RAG, and Agent runtime."""

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from src.core.config import get_settings
from src.core.db import SessionLocal
from src.core.security import require_ai_token
from src.modules.agents.api import router as agents_router
from src.modules.rag.api import router as rag_router
from src.modules.rag.packs import sync_all_latest_packs
from src.modules.rag.providers import build_rag_providers
from src.modules.rag.service import HybridRagService

settings = get_settings()
logger = logging.getLogger(__name__)


async def _startup_sync_packs() -> None:
    """Non-blocking background sync of published Knowledge Packs on boot."""
    try:
        pack_ids = tuple(p.strip() for p in settings.KNOWLEDGE_PACK_IDS.split(",") if p.strip())
        embedder, reranker = build_rag_providers(settings)
        async with SessionLocal() as db:
            service = HybridRagService(
                db,
                embedder,
                reranker,
                min_confidence=settings.RAG_MIN_CONFIDENCE,
                rerank_top_n=settings.RERANKER_TOP_N,
            )
            summaries = await sync_all_latest_packs(
                service, settings.KNOWLEDGE_PACK_REPO, pack_ids, force=False
            )
            if summaries:
                total = sum(s.unique_processed for s in summaries)
                logger.info("Auto-synced %d Knowledge Pack chunks on startup.", total)
    except Exception as exc:
        logger.warning("Startup Knowledge Pack auto-sync skipped (%s): %s", type(exc).__name__, exc)


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    task: asyncio.Task[None] | None = None
    if settings.KNOWLEDGE_PACK_AUTO_SYNC and settings.ENVIRONMENT != "test":
        task = asyncio.create_task(_startup_sync_packs())
    try:
        yield
    finally:
        if task is not None and not task.done():
            task.cancel()


app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="Document extraction, 7-stage Hybrid RAG, and LangGraph agents.",
    lifespan=_lifespan,
)

app.include_router(rag_router, prefix="/api/v1", dependencies=[Depends(require_ai_token)])
app.include_router(agents_router, prefix="/api/v1", dependencies=[Depends(require_ai_token)])


@app.get("/health")
async def health() -> dict[str, str]:
    """Liveness check."""
    return {"status": "ok", "service": "ai"}
