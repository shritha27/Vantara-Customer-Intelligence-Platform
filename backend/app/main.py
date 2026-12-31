from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    customers,
    dashboard,
    data_explorer,
    health,
    models_perf,
    predictions,
    segments,
)
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.database.init_db import init_database
from app.services.model_registry import registry

logger = logging.getLogger("vantara.main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    configure_logging(settings.log_level)
    logger.info("Starting %s v%s", settings.app_name, settings.app_version)
    init_database(seed_if_available=True)
    registry.load_all()
    status = registry.get_status()
    logger.info(
        "Artifact check complete: %d missing artifact(s). Capabilities=%s",
        status["missing_count"],
        status["capabilities"],
    )
    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Enterprise Customer Intelligence API built strictly around the trained "
            "artifacts of Vantara_Final.ipynb. Never retrains models or fabricates predictions."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    app.include_router(health.router)
    app.include_router(dashboard.router)
    app.include_router(customers.router)
    app.include_router(predictions.router)
    app.include_router(segments.router)
    app.include_router(models_perf.router)
    app.include_router(data_explorer.router)

    return app


app = create_app()
