from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Dict

import pandas as pd

from app.core.config import get_settings

logger = logging.getLogger("vantara.analytics")

BUNDLED_METRICS_PATH = (
    Path(__file__).resolve().parents[1] / "data" / "notebook_verified_metrics.json"
)


def load_verified_notebook_metrics() -> Dict[str, Any]:
    """Load verbatim metrics extracted from Vantara_Final.ipynb outputs."""
    settings = get_settings()
    nb_path = settings.resolved_results_dir / "notebook_verified_metrics.json"
    if not nb_path.exists():
        nb_path = BUNDLED_METRICS_PATH
    if not nb_path.exists():
        return {"source": "unavailable", "note": "notebook_verified_metrics.json not found"}
    with open(nb_path, encoding="utf-8") as f:
        data = json.load(f)

    # Check if live exported CSVs also exist so UI can report exact source
    results_dir = settings.resolved_results_dir
    data["exported_csv_verification"] = {
        "final_churn_model_comparison.csv": (results_dir / "final_churn_model_comparison.csv").exists(),
        "final_clv_model_comparison.csv": (results_dir / "final_clv_model_comparison.csv").exists(),
        "segment_profiles_fixed.csv": (results_dir / "segment_profiles_fixed.csv").exists(),
        "clustering_comparison.csv": (results_dir / "clustering_comparison.csv").exists(),
        "autoencoder_anomaly_results.csv": (results_dir / "autoencoder_anomaly_results.csv").exists(),
    }

    # If live CSVs were exported, cross-load them as authoritative records
    churn_csv = results_dir / "final_churn_model_comparison.csv"
    if churn_csv.exists():
        try:
            df = pd.read_csv(churn_csv)
            data["exported_churn_csv_rows"] = df.to_dict(orient="records")
        except Exception as exc:
            logger.warning("Failed reading %s: %s", churn_csv, exc)

    clv_csv = results_dir / "final_clv_model_comparison.csv"
    if clv_csv.exists():
        try:
            df = pd.read_csv(clv_csv)
            data["exported_clv_csv_rows"] = df.to_dict(orient="records")
        except Exception as exc:
            logger.warning("Failed reading %s: %s", clv_csv, exc)

    return data
