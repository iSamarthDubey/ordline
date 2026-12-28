"""Runtime configuration for the deterministic core API."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "API"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/app"
    REDIS_URL: str = "redis://127.0.0.1:6379/0"
    AI_SERVICE_URL: str = "http://127.0.0.1:8001"
    API_AUTH_TOKEN: str = ""
    AI_SERVICE_TOKEN: str = ""
    KNOWLEDGE_STORAGE_DIR: str = "storage/knowledge"


@lru_cache
def get_settings() -> Settings:
    return Settings()
