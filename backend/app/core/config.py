from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent


def _resolve_dir(raw: str, fallback_rel: str) -> Path:
    p = Path(raw)
    if not p.is_absolute():
        p = (BACKEND_DIR / p).resolve()
    if p.exists():
        return p
    alt = (PROJECT_ROOT / fallback_rel).resolve()
    return alt if alt.exists() else p


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "VANTARA Customer Intelligence API"
    app_version: str = "1.0.0"
    app_env: str = "development"
    log_level: str = "INFO"

    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"
    )

    database_url: str = Field(
        default=(
            "sqlite:////tmp/vantara.db"
            if os.getenv("VERCEL")
            else f"sqlite:///{(BACKEND_DIR / 'vantara.db').as_posix()}"
        )
    )

    models_dir: str = str(PROJECT_ROOT / "models")
    data_dir: str = str(PROJECT_ROOT / "data")
    results_dir: str = str(PROJECT_ROOT / "results")

    max_upload_size_mb: int = 10
    max_batch_rows: int = 50000

    # Configurable churn risk thresholds (90-day no-purchase churn proxy)
    churn_risk_low_max: float = 0.35
    churn_risk_medium_max: float = 0.65

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_models_dir(self) -> Path:
        return _resolve_dir(self.models_dir, "artifacts/models")

    @property
    def resolved_data_dir(self) -> Path:
        return _resolve_dir(self.data_dir, "artifacts/data")

    @property
    def resolved_results_dir(self) -> Path:
        return _resolve_dir(self.results_dir, "artifacts/results")

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def db_dialect(self) -> str:
        return self.database_url.split(":", 1)[0].split("+", 1)[0]


# Exact feature contracts verified verbatim from Vantara_Final.ipynb
CHURN_FEATURE_COLUMNS: List[str] = [
    "Recency",
    "Frequency",
    "Monetary",
    "Avg_Order_Value",
    "Unique_Products",
    "Total_Quantity",
]

CLV_FEATURE_COLUMNS: List[str] = [
    "Recency",
    "Frequency",
    "Monetary",
    "Avg_Order_Value",
    "Unique_Products",
    "Total_Quantity",
]

SEGMENTATION_FEATURE_COLUMNS: List[str] = [
    "Recency",
    "Frequency",
    "Monetary",
    "Avg_Order_Value",
]

SEGMENTATION_LOG1P_COLUMNS: List[str] = [
    "Frequency",
    "Monetary",
    "Avg_Order_Value",
]

AUTOENCODER_FEATURE_COLUMNS: List[str] = [
    "Recency",
    "Frequency",
    "Monetary",
    "Avg_Order_Value",
    "Avg_Basket_Size",
    "Unique_Products",
    "Return_Rate",
]

SEGMENT_LABELS = {
    0: "High-Value Active Customers",
    1: "Low-Value At-Risk Customers",
}

LSTM_SEQUENCE_MONTHS: List[str] = [
    "2010-10", "2010-11", "2010-12", "2011-01",
    "2011-02", "2011-03", "2011-04", "2011-05",
    "2011-06", "2011-07", "2011-08", "2011-09",
]


@lru_cache()
def get_settings() -> Settings:
    return Settings()
