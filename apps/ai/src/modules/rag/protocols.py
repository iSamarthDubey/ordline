"""Protocol-first contracts for the 7-stage Hybrid RAG pipeline."""

from typing import Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field

RagScope = Literal["client_memory", "statutory_law"]


class RagModel(BaseModel):
    """Immutable strict DTO base for RAG inputs and outputs."""

    model_config = ConfigDict(frozen=True, extra="forbid")


class RagChunkInput(RagModel):
    """Structured document or client mapping unit ready for contextual ingestion."""

    scope: RagScope
    client_id: int | None = Field(default=None, gt=0)
    source_name: str = Field(min_length=1, max_length=255)
    context_header: str = Field(min_length=1, max_length=300)
    content: str = Field(min_length=1)
    metadata: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


class RagCandidate(RagModel):
    """Retrieved candidate chunk with RRF and optional cross-encoder rerank scores."""

    chunk_id: int
    scope: RagScope
    source_name: str
    content: str
    rrf_score: float = Field(ge=0.0)
    rerank_score: float | None = Field(default=None, ge=0.0, le=1.0)
    metadata: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


class RagSearchResult(RagModel):
    """Confidence-gated RAG output consumed by specialist agents."""

    normalized_query: str
    candidates: tuple[RagCandidate, ...]
    needs_human_review: bool
    max_score: float = Field(ge=0.0, le=1.0)


class EmbeddingProvider(Protocol):
    """Pluggable dense vector provider (Cloud API or local Ollama/BGE)."""

    async def embed_documents(self, texts: list[str]) -> list[list[float]]: ...

    async def embed_query(self, text: str) -> list[float]: ...


class Reranker(Protocol):
    """Pluggable cross-encoder reranker scoring (query, document) pairs jointly."""

    async def score(self, query: str, documents: list[str]) -> list[float]: ...
