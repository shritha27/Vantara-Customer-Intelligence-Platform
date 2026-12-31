from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd

from app.core.config import get_settings

logger = logging.getLogger("vantara.models")


def _try_load_joblib(path: Path) -> Optional[Any]:
    if not path.exists():
        return None
    try:
        import joblib

        obj = joblib.load(path)
        logger.info("Loaded joblib artifact: %s (%s)", path.name, type(obj).__name__)
        return obj
    except Exception as exc:
        logger.error("Failed to load %s: %s", path, exc)
        return None


def _try_load_keras(path: Path) -> Optional[Any]:
    if not path.exists():
        return None
    try:
        from tensorflow.keras.models import load_model

        obj = load_model(path)
        logger.info("Loaded Keras model: %s (%s)", path.name, type(obj).__name__)
        return obj
    except ImportError:
        logger.warning(
            "TensorFlow is not installed; skipping Keras model %s. "
            "Install tensorflow==2.22.0 to enable deep learning inference.",
            path.name,
        )
        return None
    except Exception as exc:
        logger.error("Failed to load Keras model %s: %s", path, exc)
        return None


class ModelRegistry:
    """Singleton registry that loads existing trained artifacts once at startup.

    Strict rule: NEVER trains, retrains, substitutes, or fabricates missing artifacts.
    """

    def __init__(self) -> None:
        self.loaded = False
        self.metadata: Dict[str, Any] = {}
        self.churn_model: Any = None
        self.clv_purchase_model: Any = None
        self.clv_spending_model: Any = None
        self.kmeans_model: Any = None
        self.segmentation_scaler: Any = None
        self.ann_model: Any = None
        self.ann_scaler: Any = None
        self.lstm_model: Any = None
        self.lstm_scaler: Any = None
        self.autoencoder_model: Any = None
        self.autoencoder_scaler: Any = None
        self.lime_background: Optional[pd.DataFrame] = None
        self.load_errors: Dict[str, str] = {}

    def load_all(self) -> None:
        settings = get_settings()
        models_dir = settings.resolved_models_dir
        data_dir = settings.resolved_data_dir

        logger.info("Loading artifacts from models_dir=%s data_dir=%s", models_dir, data_dir)

        meta_path = models_dir / "model_metadata.json"
        if meta_path.exists():
            try:
                with open(meta_path, encoding="utf-8") as f:
                    self.metadata = json.load(f)
                logger.info("Loaded model_metadata.json")
            except Exception as exc:
                self.load_errors["model_metadata.json"] = str(exc)

        self.churn_model = _try_load_joblib(models_dir / "final_churn_model.pkl")
        self.clv_purchase_model = _try_load_joblib(models_dir / "clv_purchase_probability_model.pkl")
        self.clv_spending_model = _try_load_joblib(models_dir / "clv_spending_model.pkl")
        self.kmeans_model = _try_load_joblib(models_dir / "kmeans_model.pkl")
        self.segmentation_scaler = _try_load_joblib(models_dir / "segmentation_scaler.pkl")
        self.ann_scaler = _try_load_joblib(models_dir / "ann_scaler.pkl")
        self.lstm_scaler = _try_load_joblib(models_dir / "lstm_scaler.pkl")
        self.autoencoder_scaler = _try_load_joblib(models_dir / "autoencoder_scaler.pkl")

        self.ann_model = _try_load_keras(models_dir / "ann_churn_model.keras")
        self.lstm_model = _try_load_keras(models_dir / "lstm_churn_model.keras")
        self.autoencoder_model = _try_load_keras(models_dir / "autoencoder_model.keras")

        lime_path = data_dir / "lime_background.csv"
        if lime_path.exists():
            try:
                self.lime_background = pd.read_csv(lime_path)
            except Exception as exc:
                self.load_errors["lime_background.csv"] = str(exc)

        self.loaded = True

    @property
    def anomaly_threshold(self) -> Optional[float]:
        meta_val = (
            self.metadata.get("models", {})
            .get("anomaly_autoencoder", {})
            .get("anomaly_threshold")
        )
        if meta_val is not None:
            return float(meta_val)
        return None

    @property
    def autoencoder_medians(self) -> Dict[str, float]:
        return (
            self.metadata.get("models", {})
            .get("anomaly_autoencoder", {})
            .get("imputation_medians", {})
        )

    def get_status(self) -> Dict[str, Any]:
        settings = get_settings()
        models_dir = settings.resolved_models_dir
        data_dir = settings.resolved_data_dir
        results_dir = settings.resolved_results_dir

        def _entry(obj: Any, fname: str, folder: Path, note: str = "") -> Dict[str, Any]:
            fp = folder / fname
            return {
                "file": fname,
                "path": str(fp),
                "exists_on_disk": fp.exists(),
                "loaded_in_memory": obj is not None,
                "status": "ready" if obj is not None else ("load_failed" if fp.exists() else "missing"),
                "note": note,
            }

        artifacts = {
            "churn_xgboost": _entry(self.churn_model, "final_churn_model.pkl", models_dir, "Primary churn model (ROC-AUC 0.804)"),
            "clv_stage1_purchase": _entry(self.clv_purchase_model, "clv_purchase_probability_model.pkl", models_dir, "LR pipeline predicting P(Churn=1); purchase prob = 1 - p"),
            "clv_stage2_spending": _entry(self.clv_spending_model, "clv_spending_model.pkl", models_dir, "GBR Huber log1p model on positive spenders"),
            "segmentation_kmeans": _entry(self.kmeans_model, "kmeans_model.pkl", models_dir, "K-Means K=2 model (not saved in original notebook; export via Colab script)"),
            "segmentation_scaler": _entry(self.segmentation_scaler, "segmentation_scaler.pkl", models_dir, "StandardScaler for log1p-transformed Freq/Mon/AOV + raw Recency"),
            "ann_churn": _entry(self.ann_model, "ann_churn_model.keras", models_dir, "Requires TensorFlow"),
            "ann_scaler": _entry(self.ann_scaler, "ann_scaler.pkl", models_dir),
            "lstm_churn": _entry(self.lstm_model, "lstm_churn_model.keras", models_dir, "Requires TensorFlow + 12-month sequence"),
            "lstm_scaler": _entry(self.lstm_scaler, "lstm_scaler.pkl", models_dir),
            "autoencoder": _entry(self.autoencoder_model, "autoencoder_model.keras", models_dir, "Requires TensorFlow + anomaly_threshold in model_metadata.json"),
            "autoencoder_scaler": _entry(self.autoencoder_scaler, "autoencoder_scaler.pkl", models_dir),
            "model_metadata": {
                "file": "model_metadata.json",
                "exists_on_disk": (models_dir / "model_metadata.json").exists(),
                "loaded_in_memory": bool(self.metadata),
                "status": "ready" if self.metadata else "missing",
                "note": "Required for anomaly threshold & imputation medians",
            },
            "lime_background": {
                "file": "lime_background.csv",
                "exists_on_disk": (data_dir / "lime_background.csv").exists(),
                "loaded_in_memory": self.lime_background is not None,
                "status": "ready" if self.lime_background is not None else "missing",
                "note": "Training background matrix for LIME explanations",
            },
        }

        missing_files: List[str] = [
            info["file"] for info in artifacts.values() if info["status"] != "ready"
        ]

        return {
            "models_dir": str(models_dir),
            "data_dir": str(data_dir),
            "results_dir": str(results_dir),
            "artifacts": artifacts,
            "missing_count": len(missing_files),
            "missing_files": missing_files,
            "capabilities": {
                "churn_prediction": self.churn_model is not None,
                "revenue_90d_prediction": (
                    self.clv_purchase_model is not None and self.clv_spending_model is not None
                ),
                "live_segmentation": (
                    self.kmeans_model is not None and self.segmentation_scaler is not None
                ),
                "anomaly_detection": (
                    self.autoencoder_model is not None
                    and self.autoencoder_scaler is not None
                    and self.anomaly_threshold is not None
                ),
                "shap_explanations": self.churn_model is not None,
                "lime_explanations": (
                    self.churn_model is not None and self.lime_background is not None
                ),
                "product_recommendations": False,
            },
            "data_files": {
                "customer_features_exploratory.csv": (data_dir / "customer_features_exploratory.csv").exists(),
                "churn_model_dataset.csv": (data_dir / "churn_model_dataset.csv").exists(),
                "clv_model_dataset.csv": (data_dir / "clv_model_dataset.csv").exists(),
                "eda_monthly_revenue.csv": (data_dir / "eda_monthly_revenue.csv").exists(),
                "eda_country_revenue.csv": (data_dir / "eda_country_revenue.csv").exists(),
                "segment_profiles_fixed.csv": (results_dir / "segment_profiles_fixed.csv").exists(),
                "final_customer_segments.csv": (results_dir / "final_customer_segments.csv").exists(),
                "autoencoder_anomaly_results.csv": (results_dir / "autoencoder_anomaly_results.csv").exists(),
                "notebook_verified_metrics.json": (results_dir / "notebook_verified_metrics.json").exists(),
            },
        }


registry = ModelRegistry()
