"""Health check endpoints for Mood Companion API."""

from fastapi import APIRouter, Depends
from fastapi import HTTPException
from app.models import HealthResponse
from app.config import settings

router = APIRouter(prefix="/v1", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Basic health check endpoint."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
    )


@router.get("/version")
async def version() -> dict:
    """Version info endpoint."""
    return {
        "version": settings.app_version,
        "service": settings.app_name,
        "environment": settings.environment,
    }