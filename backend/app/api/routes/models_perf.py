from __future__ import annotations

from fastapi import APIRouter

from app.services.analytics_service import load_verified_notebook_metrics
from app.services.model_registry import registry

router = APIRouter(prefix="/api/models", tags=["Model Performance"])


@router.get("/performance")
def get_model_performance():
    metrics = load_verified_notebook_metrics()
    status = registry.get_status()
    return {
        **metrics,
        "registry_capabilities": status["capabilities"],
        "missing_artifact_count": status["missing_count"],
        "missing_files": status["missing_files"],
    }
