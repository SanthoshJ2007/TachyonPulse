"""FastAPI application factory and ASGI entry point."""

import uvicorn
from fastapi import FastAPI

from . import __version__
from .api.routes import health, sessions
from .config import get_settings


def create_app() -> FastAPI:
    """Build the FastAPI application."""

    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version=__version__,
        description="Backend API for sampled Python profiling sessions.",
    )
    application.include_router(health.router, prefix="/health", tags=["health"])
    application.include_router(sessions.router, prefix="/api/v1/sessions", tags=["sessions"])
    return application


app = create_app()


def run() -> None:
    """Run the development server through the installed project command."""

    uvicorn.run("tachyonpulse.main:app", host="127.0.0.1", port=8000, reload=False)
