"""FastAPI entry point for Mood Companion backend."""

from fastapi import FastAPI

from app.api.v1.health import router as health_router
from app.api.v1.emotion import router as emotion_router
from app.api.v1.recommendations import router as rec_router
from app.api.v1.ai_chat import router as ai_router

app = FastAPI(
    title="Mood Companion API",
    description="Backend API for the Mood Companion AI-powered emotional companion application",
    version="0.1.0",
)

# Manually include router routes (include_router has issues in this env)
for router in [health_router, emotion_router, rec_router, ai_router]:
    for route in router.routes:
        app.router.routes.append(route)


@app.get("/health", tags=["root"])
async def health_check():
    """Basic health check endpoint."""
    return {"status": "ok", "service": "mood-companion-api"}


@app.get("/version", tags=["root"])
async def version():
    """Version info endpoint."""
    return {"version": "0.1.0", "service": "mood-companion-api"}