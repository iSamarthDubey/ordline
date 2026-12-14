"""Pluggable Embedding and Cross-Encoder Reranker adapters behind RAG protocols."""

import hashlib
import math
import re

import httpx

from src.core.config import Settings
from src.modules.rag.protocols import EmbeddingProvider, Reranker

_TOKEN_RE = re.compile(r"[a-z0-9]+")


class HashedBoWEmbeddingProvider:
    """Deterministic zero-key local embedding fallback (unit-normalized token hash)."""

    def __init__(self, expected_dim: int = 1536) -> None:
        self.expected_dim = expected_dim

    def _encode_one(self, text: str) -> list[float]:
        vec = [0.0] * self.expected_dim
        tokens = _TOKEN_RE.findall(text.lower())
        if not tokens:
            vec[0] = 1.0
            return vec
        for tok in tokens:
            digest = hashlib.sha256(tok.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "big") % self.expected_dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._encode_one(text) for text in texts]

    async def embed_query(self, text: str) -> list[float]:
        return self._encode_one(text)


class ProviderError(RuntimeError):
    """Raised when an external embedding or reranker provider returns an invalid response."""


class OpenAICompatibleEmbeddingProvider:
    """Dense embeddings via any OpenAI-compatible `/embeddings` endpoint."""

    def __init__(
        self,
        *,
        base_url: str,
        api_key: str,
        model: str,
        expected_dim: int = 1536,
        timeout: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.expected_dim = expected_dim
        self.timeout = timeout
        self._transport = transport

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload = {"model": self.model, "input": texts, "dimensions": self.expected_dim}
        async with httpx.AsyncClient(
            base_url=self.base_url, timeout=self.timeout, transport=self._transport
        ) as client:
            response = await client.post("/embeddings", headers=headers, json=payload)
            if response.status_code >= 400:
                raise ProviderError(f"Embedding provider failed with HTTP {response.status_code}.")
            body = response.json()
        items = sorted(body.get("data", []), key=lambda item: item["index"])
        vectors = [item["embedding"] for item in items]
        if len(vectors) != len(texts) or any(len(vec) != self.expected_dim for vec in vectors):
            raise ProviderError("Embedding provider returned mismatched count or vector dimension.")
        return vectors

    async def embed_query(self, text: str) -> list[float]:
        vectors = await self.embed_documents([text])
        return vectors[0]


class CohereCompatibleReranker:
    """Cross-encoder reranker via Cohere/Jina/vLLM `/rerank` REST contract."""

    def __init__(
        self,
        *,
        url: str,
        api_key: str,
        model: str,
        timeout: float = 20.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.url = url
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self._transport = transport

    async def score(self, query: str, documents: list[str]) -> list[float]:
        if not documents:
            return []
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload = {
            "model": self.model,
            "query": query,
            "documents": documents,
            "top_n": len(documents),
        }
        async with httpx.AsyncClient(timeout=self.timeout, transport=self._transport) as client:
            response = await client.post(self.url, headers=headers, json=payload)
            if response.status_code >= 400:
                raise ProviderError(f"Reranker provider failed with HTTP {response.status_code}.")
            body = response.json()
        scores = [0.0] * len(documents)
        for item in body.get("results", []):
            idx = item["index"]
            if 0 <= idx < len(documents):
                scores[idx] = float(max(0.0, min(1.0, item["relevance_score"])))
        return scores


class LexicalFallbackReranker:
    """Deterministic lexical overlap scorer for offline local dev and unit evaluation."""

    async def score(self, query: str, documents: list[str]) -> list[float]:
        q_tokens = set(_TOKEN_RE.findall(query.lower()))
        if not q_tokens:
            return [0.0 for _ in documents]
        results: list[float] = []
        for doc in documents:
            d_tokens = set(_TOKEN_RE.findall(doc.lower()))
            overlap = len(q_tokens & d_tokens) / len(q_tokens)
            results.append(round(overlap, 6))
        return results


def build_rag_providers(settings: Settings) -> tuple[EmbeddingProvider, Reranker]:
    """Instantiate configured EmbeddingProvider and Reranker adapters."""
    is_local_embed = (
        "127.0.0.1" in settings.EMBEDDING_BASE_URL
        or "localhost" in settings.EMBEDDING_BASE_URL
    )
    if settings.EMBEDDING_API_KEY or is_local_embed:
        embedder: EmbeddingProvider = OpenAICompatibleEmbeddingProvider(
            base_url=settings.EMBEDDING_BASE_URL,
            api_key=settings.EMBEDDING_API_KEY,
            model=settings.EMBEDDING_MODEL,
            expected_dim=settings.EMBEDDING_DIM,
        )
    else:
        embedder = HashedBoWEmbeddingProvider(expected_dim=settings.EMBEDDING_DIM)
    if settings.RERANKER_PROVIDER == "cohere_compat" and settings.RERANKER_API_KEY:
        reranker: Reranker = CohereCompatibleReranker(
            url=settings.RERANKER_BASE_URL,
            api_key=settings.RERANKER_API_KEY,
            model=settings.RERANKER_MODEL,
        )
    else:
        reranker = LexicalFallbackReranker()
    return embedder, reranker
