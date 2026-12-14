"""Unit tests for pluggable Embedding and Reranker providers using mock HTTP transport."""

import json

import httpx
import pytest

from src.modules.rag.providers import (
    CohereCompatibleReranker,
    LexicalFallbackReranker,
    OpenAICompatibleEmbeddingProvider,
    ProviderError,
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
