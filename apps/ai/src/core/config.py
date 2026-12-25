"""Runtime configuration for the isolated AI, RAG, and Agent service."""

from dataclasses import dataclass
from functools import lru_cache
from typing import Literal
from urllib.parse import urlparse

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "AI"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/app"
    API_BASE_URL: str = "http://127.0.0.1:8000"

    # Embedding provider config: "fastembed" (CPU ONNX BAAI/bge-small-en-v1.5),
    # "openai_compat" (OpenAI/Gemini/Ollama), or "hashed_bow" (tests only)
    EMBEDDING_PROVIDER: Literal["fastembed", "openai_compat", "hashed_bow"] = "fastembed"
    EMBEDDING_BASE_URL: str = "https://api.openai.com/v1"
    EMBEDDING_API_KEY: str = ""
    EMBEDDING_MODEL: str = "BAAI/bge-small-en-v1.5"
    EMBEDDING_DIM: int = 384
    EMBEDDING_TIMEOUT_SECONDS: float = 30.0
    EMBEDDING_MAX_RETRIES: int = 2

    # Reranker config ("fastembed" CPU cross-encoder, "cohere_compat" API, "lexical" tests only)
    RERANKER_PROVIDER: Literal["fastembed", "cohere_compat", "lexical"] = "fastembed"
    RERANKER_BASE_URL: str = "https://api.cohere.com/v2/rerank"
    RERANKER_API_KEY: str = ""
    RERANKER_MODEL: str = "Xenova/ms-marco-MiniLM-L-6-v2"
    RERANKER_TIMEOUT_SECONDS: float = 20.0
    RERANKER_TOP_N: int = 15

    # LLM config for Tier-3 classification & RAG ask (OpenAI / Gemini / Ollama OpenAI-compat)
    LLM_BASE_URL: str = "https://api.openai.com/v1"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"
    LLM_TIMEOUT_SECONDS: float = 20.0
    LLM_TEMPERATURE: float = 0.1

    RAG_MIN_CONFIDENCE: float = 0.35
    CLASSIFIER_RAG_DIRECT_THRESHOLD: float = 0.80
    CLASSIFIER_REVIEW_THRESHOLD: float = 0.70
    KNOWLEDGE_PACK_AUTO_SYNC: bool = True
    KNOWLEDGE_PACK_REPO: str = "iSamarthDubey/ordline"
    KNOWLEDGE_PACK_IDS: str = ""
    AI_AUTH_TOKEN: str = ""


@dataclass(frozen=True, slots=True)
class LlmRuntimeConfig:
    base_url: str
    api_key: str
    model: str
    enabled: bool


_LOCAL_HOSTS = frozenset({"127.0.0.1", "localhost", "::1", "ollama", "host.docker.internal"})
_BLOCKED_METADATA_HOSTS = frozenset({"169.254.169.254", "metadata.google.internal"})


def is_local_openai_url(url: str) -> bool:
    """Return True when the OpenAI-compatible URL points to a local/Docker runtime."""
    host = (urlparse(url.strip()).hostname or "").lower()
    return host in _LOCAL_HOSTS


def resolve_llm_config(
    settings: Settings,
    *,
    api_key_override: str | None = None,
    base_url_override: str | None = None,
    model_override: str | None = None,
) -> LlmRuntimeConfig:
    """Resolve effective LLM config, allowing per-request browser BYOK header overrides."""
    base_url = (base_url_override or settings.LLM_BASE_URL).strip()
    parsed = urlparse(base_url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme not in {"http", "https"} or not host:
        raise ValueError("X-LLM-Base-URL must be a valid http:// or https:// URL.")
    if host in _BLOCKED_METADATA_HOSTS or host.startswith("169.254."):
        raise ValueError("X-LLM-Base-URL cannot target link-local metadata endpoints.")
    api_key = (api_key_override or settings.LLM_API_KEY).strip()
    model = (model_override or settings.LLM_MODEL).strip() or settings.LLM_MODEL
    return LlmRuntimeConfig(
        base_url=base_url,
        api_key=api_key,
        model=model,
        enabled=bool(api_key or is_local_openai_url(base_url)),
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
