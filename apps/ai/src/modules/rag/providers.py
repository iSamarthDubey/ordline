"""Pluggable Embedding and Cross-Encoder Reranker adapters behind RAG protocols."""

import asyncio
import hashlib
import math
import re
from functools import lru_cache

import httpx

from src.core.config import Settings
from src.modules.rag.protocols import EmbeddingProvider, Reranker

_TOKEN_RE = re.compile(r"[a-z0-9]+")
_RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


class HashedBoWEmbeddingProvider:
    """Deterministic zero-key test/offline embedding fallback (forbidden in production)."""

    model_name = "hashed-bow-v1"

    def __init__(self, expected_dim: int) -> None:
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


class FastEmbedProvider:
    """Local CPU ONNX embeddings via FastEmbed (default: BAAI/bge-small-en-v1.5, 384d)."""

    def __init__(
        self,
        *,
        model: str,
        expected_dim: int,
    ) -> None:
        self.model_name = model
        self.expected_dim = expected_dim

    @staticmethod
    @lru_cache(maxsize=2)
    def _load_model(model: str):
        try:
            from fastembed import TextEmbedding
        except ImportError as err:
            raise ProviderError(
                "fastembed is not installed; install fastembed or configure openai_compat."
            ) from err
        return TextEmbedding(model_name=model)

    def _embed_sync(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        model = self._load_model(self.model_name)
        vectors = [vec.tolist() for vec in model.embed(texts)]
        if len(vectors) != len(texts) or any(len(vec) != self.expected_dim for vec in vectors):
            raise ProviderError("FastEmbed returned mismatched count or vector dimension.")
        return vectors

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return await asyncio.to_thread(self._embed_sync, texts)

    async def embed_query(self, text: str) -> list[float]:
        vectors = await self.embed_documents([text])
        return vectors[0]


class OpenAICompatibleEmbeddingProvider:
    """Dense embeddings via any OpenAI-compatible `/embeddings` endpoint with bounded retries."""

    def __init__(
        self,
        *,
        base_url: str,
        api_key: str,
        model: str,
        expected_dim: int,
        timeout: float = 30.0,
        max_retries: int = 2,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.model_name = model
        self.expected_dim = expected_dim
        self.timeout = timeout
        self.max_retries = max_retries
        self._transport = transport

    async def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload = {"model": self.model, "input": texts, "dimensions": self.expected_dim}
        last_error: Exception | None = None
        async with httpx.AsyncClient(
            base_url=self.base_url, timeout=self.timeout, transport=self._transport
        ) as client:
            for attempt in range(self.max_retries + 1):
                try:
                    response = await client.post("/embeddings", headers=headers, json=payload)
                except httpx.HTTPError as exc:
                    last_error = exc
                    if attempt < self.max_retries:
                        await asyncio.sleep(0.2 * (attempt + 1))
                        continue
                    raise ProviderError(
                        f"Embedding provider request failed: {type(exc).__name__}."
                    ) from exc
                if response.status_code in _RETRYABLE_STATUS_CODES and attempt < self.max_retries:
                    await asyncio.sleep(0.2 * (attempt + 1))
                    continue
                if response.status_code >= 400:
                    raise ProviderError(
                        f"Embedding provider failed with HTTP {response.status_code}."
                    )
                body = response.json()
                break
            else:
                raise ProviderError("Embedding provider exhausted retries.") from last_error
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


class FastEmbedCrossEncoderReranker:
    """Local CPU ONNX neural cross-encoder reranker via FastEmbed (sigmoid-normalized)."""

    def __init__(self, *, model: str) -> None:
        self.model_name = model

    @staticmethod
    @lru_cache(maxsize=2)
    def _load_model(model: str):
        try:
            from fastembed.rerank.cross_encoder import TextCrossEncoder
        except ImportError as err:
            raise ProviderError(
                "fastembed is not installed; install fastembed or configure cohere_compat."
            ) from err
        return TextCrossEncoder(model_name=model)

    @staticmethod
    def _sigmoid(logit: float) -> float:
        clamped = max(-50.0, min(50.0, float(logit)))
        return round(1.0 / (1.0 + math.exp(-clamped)), 6)

    def _score_sync(self, query: str, documents: list[str]) -> list[float]:
        if not documents:
            return []
        encoder = self._load_model(self.model_name)
        raw_scores = list(encoder.rerank(query, documents))
        if len(raw_scores) != len(documents):
            raise ProviderError("FastEmbed cross-encoder returned mismatched score count.")
        return [self._sigmoid(score) for score in raw_scores]

    async def score(self, query: str, documents: list[str]) -> list[float]:
        return await asyncio.to_thread(self._score_sync, query, documents)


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
    """Instantiate configured EmbeddingProvider and Reranker adapters (fail-closed in prod)."""
    env = settings.ENVIRONMENT.lower()
    is_strict_env = env in {"production", "staging"}
    is_local_embed = (
        "127.0.0.1" in settings.EMBEDDING_BASE_URL
        or "localhost" in settings.EMBEDDING_BASE_URL
    )

    if settings.EMBEDDING_PROVIDER == "hashed_bow":
        if is_strict_env:
            raise ProviderError("HashedBoWEmbeddingProvider is forbidden in production/staging.")
        embedder: EmbeddingProvider = HashedBoWEmbeddingProvider(
            expected_dim=settings.EMBEDDING_DIM
        )
    elif settings.EMBEDDING_PROVIDER == "fastembed":
        embedder = FastEmbedProvider(
            model=settings.EMBEDDING_MODEL,
            expected_dim=settings.EMBEDDING_DIM,
        )
    elif settings.EMBEDDING_API_KEY or is_local_embed:
        embedder = OpenAICompatibleEmbeddingProvider(
            base_url=settings.EMBEDDING_BASE_URL,
            api_key=settings.EMBEDDING_API_KEY,
            model=settings.EMBEDDING_MODEL,
            expected_dim=settings.EMBEDDING_DIM,
            timeout=settings.EMBEDDING_TIMEOUT_SECONDS,
            max_retries=settings.EMBEDDING_MAX_RETRIES,
        )
    elif is_strict_env:
        raise ProviderError(
            "EMBEDDING_API_KEY (or fastembed) is required in production/staging."
        )
    else:
        embedder = HashedBoWEmbeddingProvider(expected_dim=settings.EMBEDDING_DIM)

    if settings.RERANKER_PROVIDER == "lexical":
        if is_strict_env:
            raise ProviderError("LexicalFallbackReranker is forbidden in production/staging.")
        reranker: Reranker = LexicalFallbackReranker()
    elif settings.RERANKER_PROVIDER == "fastembed":
        reranker = FastEmbedCrossEncoderReranker(model=settings.RERANKER_MODEL)
    elif settings.RERANKER_PROVIDER == "cohere_compat":
        if not settings.RERANKER_API_KEY and is_strict_env:
            raise ProviderError(
                "RERANKER_API_KEY is required for cohere_compat in production/staging."
            )
        if settings.RERANKER_API_KEY:
            reranker = CohereCompatibleReranker(
                url=settings.RERANKER_BASE_URL,
                api_key=settings.RERANKER_API_KEY,
                model=settings.RERANKER_MODEL,
                timeout=settings.RERANKER_TIMEOUT_SECONDS,
            )
        else:
            reranker = LexicalFallbackReranker()
    else:
        reranker = LexicalFallbackReranker()
    return embedder, reranker
