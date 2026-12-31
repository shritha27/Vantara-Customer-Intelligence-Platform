from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.services.model_registry import registry

router = APIRouter(tags=["Health & System"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    status = registry.get_status()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "database": {
            "connected": db_ok,
            "dialect": settings.db_dialect,
        },
        "risk_thresholds": {
            "low_max": settings.churn_risk_low_max,
            "medium_max": settings.churn_risk_medium_max,
        },
        "artifacts": status["artifacts"],
        "data_files": status["data_files"],
        "capabilities": status["capabilities"],
        "missing_artifact_count": status["missing_count"],
        "missing_files": status["missing_files"],
        "models_dir": status["models_dir"],
        "data_dir": status["data_dir"],
        "results_dir": status["results_dir"],
    }
