import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.api import api_router
from app.api.v1.endpoints.health import router as health_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown events."""
    logger.info(f"Starting {settings.PROJECT_NAME} v{settings.VERSION} [{settings.ENVIRONMENT}]")
    if settings.ENVIRONMENT != "testing" and not os.environ.get("PYTEST_CURRENT_TEST"):
        try:
            from app.db.session import engine, Base
            import app.models
            Base.metadata.create_all(bind=engine)
            logger.info("Database models verified and synchronized.")
        except Exception as e:
            logger.warning(f"Startup database synchronization notice: {e}")
    yield
    logger.info(f"Shutting down {settings.PROJECT_NAME}")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="AgriNexus AI — Intelligent agricultural assistant backend with PostGIS spatial support.",
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Configuration
if settings.CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Include API v1 router
app.include_router(api_router, prefix=settings.API_V1_STR)

# Direct root /health endpoint for Docker & Cloud health probes
app.include_router(health_router, tags=["Health & Diagnostics"])

# Top-level /api/agent route requested in specification
from app.api.v1.endpoints.agent import router as direct_agent_router
app.include_router(direct_agent_router, prefix="/api", tags=["Agent AI Farming Mentor"])


@app.get("/", tags=["Root"])
def root():
    """Root welcome endpoint providing service metadata."""
    return {
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "docs": "/docs",
        "redoc": "/redoc",
        "health": "/health",
        "api_v1": f"{settings.API_V1_STR}/health",
    }
