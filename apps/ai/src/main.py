"""FastAPI entrypoint for the isolated AI, Hybrid RAG, and Agent runtime."""

from fastapi import FastAPI

from src.core.config import get_settings
from src.modules.agents.api import router as agents_router
from src.modules.rag.api import router as rag_router

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="Document extraction, 7-stage Hybrid RAG, and LangGraph agents.",
)

app.include_router(rag_router, prefix="/api/v1")
app.include_router(agents_router, prefix="/api/v1")


@app.get("/health")
async def health() -> dict[str, str]:
    """Liveness check."""
    return {"status": "ok", "service": "ai"}
