"""Unit tests for pluggable Embedding and Reranker providers using mock HTTP transport."""

import json

import httpx
import pytest

from src.core.config import Settings
from src.modules.rag.providers import (
    CohereCompatibleReranker,
    FastEmbedCrossEncoderReranker,
    FastEmbedProvider,
    HashedBoWEmbeddingProvider,
    LexicalFallbackReranker,
    OpenAICompatibleEmbeddingProvider,
    ProviderError,
    build_rag_providers,
)


async def test_openai_compat_embedding_provider_orders_and_validates_dim() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/v1/embeddings"
        return httpx.Response(
            200,
            json={
                "data": [
                    {"index": 1, "embedding": [0.2, 0.2, 0.2, 0.2]},
                    {"index": 0, "embedding": [0.1, 0.1, 0.1, 0.1]},
                ]
            },
        )

    provider = OpenAICompatibleEmbeddingProvider(
        base_url="https://mock.local/v1",
        api_key="test-key",
        model="text-embedding-3-small",
        expected_dim=4,
        transport=httpx.MockTransport(handler),
    )
    vectors = await provider.embed_documents(["first", "second"])
    assert vectors == [[0.1, 0.1, 0.1, 0.1], [0.2, 0.2, 0.2, 0.2]]


async def test_openai_compat_embedding_rejects_wrong_dimension() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"data": [{"index": 0, "embedding": [0.1, 0.2]}]})

    provider = OpenAICompatibleEmbeddingProvider(
        base_url="https://mock.local/v1",
        api_key="test-key",
        model="text-embedding-3-small",
        expected_dim=4,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(ProviderError):
        await provider.embed_query("hello")


async def test_cohere_compat_reranker_maps_scores_by_index() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        assert payload["query"] == "AWS cloud"
        return httpx.Response(
            200,
            json={
                "results": [
                    {"index": 1, "relevance_score": 0.91},
                    {"index": 0, "relevance_score": 0.12},
                ]
            },
        )

    reranker = CohereCompatibleReranker(
        url="https://mock.local/v2/rerank",
        api_key="test-key",
        model="rerank-v3.5",
        transport=httpx.MockTransport(handler),
    )
    scores = await reranker.score("AWS cloud", ["Airtel bill", "AWS hosting"])
    assert scores == [0.12, 0.91]


async def test_lexical_fallback_reranker_scores_overlap() -> None:
    reranker = LexicalFallbackReranker()
    scores = await reranker.score(
        "ZOMATO MEDIA staff lunch", ["Zomato Media Pvt Ltd", "HDFC Interest"]
    )
    assert scores[0] > scores[1]


def test_build_rag_providers_forbids_hashed_bow_in_production() -> None:
    settings = Settings(ENVIRONMENT="production", EMBEDDING_PROVIDER="hashed_bow")
    with pytest.raises(ProviderError, match="forbidden"):
        build_rag_providers(settings)


def test_build_rag_providers_requires_api_key_for_openai_in_production() -> None:
    settings = Settings(
        ENVIRONMENT="production",
        EMBEDDING_PROVIDER="openai_compat",
        EMBEDDING_API_KEY="",
    )
    with pytest.raises(ProviderError, match="EMBEDDING_API_KEY"):
        build_rag_providers(settings)


def test_build_rag_providers_defaults_to_fastembed_384() -> None:
    settings = Settings(ENVIRONMENT="production")
    embedder, _ = build_rag_providers(settings)
    assert isinstance(embedder, FastEmbedProvider)
    assert embedder.expected_dim == 384
    assert embedder.model_name == "BAAI/bge-small-en-v1.5"


def test_hashed_bow_allowed_in_test_environment() -> None:
    settings = Settings(ENVIRONMENT="test", EMBEDDING_PROVIDER="hashed_bow")
    embedder, _ = build_rag_providers(settings)
    assert isinstance(embedder, HashedBoWEmbeddingProvider)


def test_build_rag_providers_requires_reranker_key_in_production() -> None:
    settings = Settings(
        ENVIRONMENT="production",
        RERANKER_PROVIDER="cohere_compat",
        RERANKER_API_KEY="",
    )
    with pytest.raises(ProviderError, match="RERANKER_API_KEY"):
        build_rag_providers(settings)


def test_build_rag_providers_forbids_lexical_reranker_in_production() -> None:
    settings = Settings(ENVIRONMENT="production", RERANKER_PROVIDER="lexical")
    with pytest.raises(ProviderError, match="forbidden"):
        build_rag_providers(settings)


def test_build_rag_providers_defaults_to_fastembed_reranker() -> None:
    settings = Settings(ENVIRONMENT="production")
    _, reranker = build_rag_providers(settings)
    assert isinstance(reranker, FastEmbedCrossEncoderReranker)
    assert reranker.model_name == "Xenova/ms-marco-MiniLM-L-6-v2"


def test_fastembed_cross_encoder_sigmoid_bounds() -> None:
    assert FastEmbedCrossEncoderReranker._sigmoid(0.0) == 0.5
    assert 0.0 < FastEmbedCrossEncoderReranker._sigmoid(-10.0) < 0.01
    assert 0.99 < FastEmbedCrossEncoderReranker._sigmoid(10.0) < 1.0


def test_resolve_llm_config_byok_overrides() -> None:
    from src.core.config import resolve_llm_config

    base = Settings(ENVIRONMENT="development", LLM_API_KEY="", LLM_MODEL="gpt-4o-mini")
    default_cfg = resolve_llm_config(base)
    assert default_cfg.enabled is False

    override = resolve_llm_config(
        base,
        api_key_override="sk-user-key",
        base_url_override="https://api.groq.com/openai/v1",
        model_override="llama-3.3-70b-versatile",
    )
    assert override.enabled is True
    assert override.api_key == "sk-user-key"
    assert override.base_url == "https://api.groq.com/openai/v1"
    assert override.model == "llama-3.3-70b-versatile"

    ollama_cfg = resolve_llm_config(base, base_url_override="http://host.docker.internal:11434/v1")
    assert ollama_cfg.enabled is True

    with pytest.raises(ValueError, match="http"):
        resolve_llm_config(base, base_url_override="ftp://invalid.local")

    with pytest.raises(ValueError, match="metadata"):
        resolve_llm_config(base, base_url_override="http://169.254.169.254/latest/meta-data")
