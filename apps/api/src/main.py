"""FastAPI entrypoint for the deterministic accounting & compliance core."""

from fastapi import Depends, FastAPI

from src.core.config import get_settings
from src.modules.accounting.api import router as accounting_router
from src.modules.auth.api import router as auth_router
from src.modules.auth.dependencies import require_org_access
from src.modules.clients.api import router as clients_router
from src.modules.connectors.api import router as connectors_router
from src.modules.ingestion.api import router as ingestion_router
from src.modules.knowledge.api import router as knowledge_router
from src.modules.reconcile.api import router as reconcile_router

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="Deterministic accounting, reconciliation, and connector core.",
)

# Public SSO endpoints; protected by session cookies / OIDC PKCE.
app.include_router(auth_router, prefix="/api/v1")

app.include_router(clients_router, prefix="/api/v1", dependencies=[Depends(require_org_access)])
app.include_router(ingestion_router, prefix="/api/v1", dependencies=[Depends(require_org_access)])
app.include_router(knowledge_router, prefix="/api/v1", dependencies=[Depends(require_org_access)])
app.include_router(accounting_router, prefix="/api/v1", dependencies=[Depends(require_org_access)])
app.include_router(reconcile_router, prefix="/api/v1", dependencies=[Depends(require_org_access)])
app.include_router(connectors_router, prefix="/api/v1", dependencies=[Depends(require_org_access)])


@app.get("/health")
async def health() -> dict[str, str]:
    """Liveness check."""
    return {"status": "ok", "service": "api"}
