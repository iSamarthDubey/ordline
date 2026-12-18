"""Async SQLAlchemy 2.0 engine and declarative base for AI Runtime."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from src.core.config import get_settings


class Base(DeclarativeBase):
    """Shared declarative base for AI & RAG persistence models."""


_settings = get_settings()
engine = create_async_engine(_settings.DATABASE_URL, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    """Yield an async database session for AI & RAG persistence."""
    async with SessionLocal() as session:
        yield session
