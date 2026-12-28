"""Default shared workspace context for the open-access local app."""

from typing import Annotated

from fastapi import Depends
from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.db import get_db

WORKSPACE_ORG_KEY = "ordline.org_id"


async def require_workspace_org(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    """Attach the single workspace org when organizations exist in the schema.

    The app runs without sign-in or sign-up; every request shares one workspace.
    """
    conn = await db.connection()
    tables = await conn.run_sync(lambda sync: inspect(sync).get_table_names())
    if "organizations" not in tables:
        return
    org_id = await db.scalar(
        text("SELECT id FROM organizations WHERE slug = 'local-dev' ORDER BY id LIMIT 1")
    )
    if org_id is None:
        org_id = await db.scalar(text("SELECT id FROM organizations ORDER BY id LIMIT 1"))
    if org_id is not None:
        db.info[WORKSPACE_ORG_KEY] = org_id
