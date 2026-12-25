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

    # Multi-org SSO (OIDC) auth
    AUTH_SECRET: str = ""
    WEB_BASE_URL: str = "http://localhost:3000"
    API_BASE_URL: str = "http://127.0.0.1:8000"
    AUTH_COOKIE_SECURE: bool = False
    AUTH_DEV_LOGIN_ENABLED: bool = False
    AUTH_SESSION_HOURS: int = 8
    AUTH_REFRESH_DAYS: int = 14
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    MICROSOFT_CLIENT_ID: str = ""
    MICROSOFT_CLIENT_SECRET: str = ""
    MICROSOFT_TENANT: str = "common"
    APPLE_CLIENT_ID: str = ""
    APPLE_TEAM_ID: str = ""
    APPLE_KEY_ID: str = ""
    APPLE_PRIVATE_KEY: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
