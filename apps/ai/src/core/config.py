"""Runtime configuration for the isolated AI, RAG, and Agent service."""

from functools import lru_cache
from typing import Literal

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

    # Reranker config ("cohere_compat" for Cohere/Jina/vLLM, "lexical" for offline dev fallback)
    RERANKER_PROVIDER: Literal["cohere_compat", "lexical"] = "lexical"
    RERANKER_BASE_URL: str = "https://api.cohere.com/v2/rerank"
    RERANKER_API_KEY: str = ""
    RERANKER_MODEL: str = "rerank-v3.5"
    RERANKER_TIMEOUT_SECONDS: float = 20.0

    # LLM config for Tier-3 classification & RAG ask (OpenAI / Gemini / Ollama OpenAI-compat)
    LLM_BASE_URL: str = "https://api.openai.com/v1"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"
    LLM_TIMEOUT_SECONDS: float = 20.0
    LLM_TEMPERATURE: float = 0.1

    RAG_MIN_CONFIDENCE: float = 0.35
    CLASSIFIER_RAG_DIRECT_THRESHOLD: float = 0.80
    CLASSIFIER_REVIEW_THRESHOLD: float = 0.70


@lru_cache
def get_settings() -> Settings:
    return Settings()
