from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd

from app.core.config import (
    AUTOENCODER_FEATURE_COLUMNS,
    CHURN_FEATURE_COLUMNS,
    CLV_FEATURE_COLUMNS,
    SEGMENT_LABELS,
    SEGMENTATION_FEATURE_COLUMNS,
    SEGMENTATION_LOG1P_COLUMNS,
    get_settings,
)
from app.core.exceptions import ArtifactMissingError
from app.services.model_registry import registry

logger = logging.getLogger("vantara.predictions")


def classify_churn_risk(prob: float, low_max: Optional[float] = None, medium_max: Optional[float] = None) -> str:
    settings = get_settings()
    low = settings.churn_risk_low_max if low_max is None else low_max
    med = settings.churn_risk_medium_max if medium_max is None else medium_max
    if prob < low:
        return "Low Risk"
    if prob < med:
        return "Medium Risk"
    return "High Risk"


def _compute_shap_local(df_row: pd.DataFrame) -> Optional[List[Dict[str, Any]]]:
    try:
        import shap

        explainer = shap.TreeExplainer(registry.churn_model)
        vals = explainer.shap_values(df_row)
        row_vals = np.array(vals).reshape(-1)
        items = [
            {
                "feature": feat,
                "value": float(df_row.iloc[0][feat]),
                "shap_value": float(row_vals[i]),
                "impact": "increases_churn_risk" if row_vals[i] > 0 else "reduces_churn_risk",
            }
            for i, feat in enumerate(CHURN_FEATURE_COLUMNS)
        ]
        items.sort(key=lambda x: abs(x["shap_value"]), reverse=True)
        return items
    except Exception as exc:
        logger.debug("SHAP explanation unavailable: %s", exc)
        return None


def predict_churn_df(
    df: pd.DataFrame,
    include_shap: bool = False,
    low_max: Optional[float] = None,
    medium_max: Optional[float] = None,
) -> List[Dict[str, Any]]:
    if registry.churn_model is None:
        raise ArtifactMissingError(
            "Trained XGBoost churn model (models/final_churn_model.pkl) is not loaded.",
            missing_files=["models/final_churn_model.pkl"],
            required_features=CHURN_FEATURE_COLUMNS,
        )

    settings = get_settings()
    low = settings.churn_risk_low_max if low_max is None else low_max
    med = settings.churn_risk_medium_max if medium_max is None else medium_max

    X = df[CHURN_FEATURE_COLUMNS].astype(float)
    probs = registry.churn_model.predict_proba(X)[:, 1]
    preds = (probs >= 0.5).astype(int)

    results: List[Dict[str, Any]] = []
    for idx in range(len(X)):
        p = float(probs[idx])
        cid = int(df.iloc[idx]["Customer ID"]) if "Customer ID" in df.columns and pd.notna(df.iloc[idx]["Customer ID"]) else None
        item: Dict[str, Any] = {
            "customer_id": cid,
            "model_name": "XGBoost (final_churn_model.pkl)",
            "churn_probability": round(p, 6),
            "predicted_churn": int(preds[idx]),
            "risk_category": classify_churn_risk(p, low, med),
            "thresholds_used": {"low_max": low, "medium_max": med, "classification": 0.5},
            "feature_order": CHURN_FEATURE_COLUMNS,
            "explanation": _compute_shap_local(X.iloc[[idx]]) if include_shap and len(X) == 1 else None,
        }
        results.append(item)
    return results


def predict_clv_df(df: pd.DataFrame) -> List[Dict[str, Any]]:
    missing = []
    if registry.clv_purchase_model is None:
        missing.append("models/clv_purchase_probability_model.pkl")
    if registry.clv_spending_model is None:
        missing.append("models/clv_spending_model.pkl")
    if missing:
        raise ArtifactMissingError(
            "Two-stage 90-day future revenue model artifact(s) are not loaded.",
            missing_files=missing,
            required_features=CLV_FEATURE_COLUMNS,
        )

    X = df[CLV_FEATURE_COLUMNS].astype(float)
    # CRITICAL: Stage 1 saves lr_model predicting P(Churn=1), so P(Purchase) = 1 - P(Churn=1)
    purchase_probs = 1.0 - registry.clv_purchase_model.predict_proba(X)[:, 1]
    # Stage 2 predicts log1p(Future_CLV_90D) for positive spenders only -> inverse expm1
    cond_spending = np.maximum(0.0, np.expm1(registry.clv_spending_model.predict(X)))
    expected_rev_90d = purchase_probs * cond_spending

    results: List[Dict[str, Any]] = []
    for idx in range(len(X)):
        cid = int(df.iloc[idx]["Customer ID"]) if "Customer ID" in df.columns and pd.notna(df.iloc[idx]["Customer ID"]) else None
        results.append(
            {
                "customer_id": cid,
                "purchase_probability": round(float(purchase_probs[idx]), 6),
                "expected_spending_conditional": round(float(cond_spending[idx]), 2),
                "predicted_revenue_90d": round(float(expected_rev_90d[idx]), 2),
                "stage1_model": "LogisticRegression Pipeline (1 - P(Churn=1))",
                "stage2_model": "GradientBoostingRegressor Huber (expm1)",
                "feature_order": CLV_FEATURE_COLUMNS,
            }
        )
    return results


def predict_segment_df(df: pd.DataFrame) -> List[Dict[str, Any]]:
    missing = []
    if registry.kmeans_model is None:
        missing.append("models/kmeans_model.pkl")
    if registry.segmentation_scaler is None:
        missing.append("models/segmentation_scaler.pkl")
    if missing:
        raise ArtifactMissingError(
            "Customer segmentation model/scaler artifact(s) are not loaded.",
            missing_files=missing,
            required_features=SEGMENTATION_FEATURE_COLUMNS,
            hint="kmeans_model.pkl was not saved in the original notebook cells. Run the Colab export script to save kmeans_model.pkl alongside segmentation_scaler.pkl.",
        )

    X = df[SEGMENTATION_FEATURE_COLUMNS].astype(float).copy()
    # Exact notebook preprocessing: log1p ONLY on Frequency, Monetary, Avg_Order_Value
    for col in SEGMENTATION_LOG1P_COLUMNS:
        X[col] = np.log1p(np.clip(X[col], 0.0, None))

    X_scaled = registry.segmentation_scaler.transform(X)
    clusters = registry.kmeans_model.predict(X_scaled)

    seg_names = registry.metadata.get("models", {}).get("segmentation_kmeans", {}).get("segment_names", {})
    results: List[Dict[str, Any]] = []
    for idx in range(len(X)):
        c = int(clusters[idx])
        label = seg_names.get(str(c)) or SEGMENT_LABELS.get(c, f"Cluster {c}")
        cid = int(df.iloc[idx]["Customer ID"]) if "Customer ID" in df.columns and pd.notna(df.iloc[idx]["Customer ID"]) else None
        results.append(
            {
                "customer_id": cid,
                "kmeans_cluster": c,
                "customer_segment": label,
                "feature_order": SEGMENTATION_FEATURE_COLUMNS,
                "log1p_applied_to": SEGMENTATION_LOG1P_COLUMNS,
            }
        )
    return results


def predict_anomaly_df(df: pd.DataFrame) -> List[Dict[str, Any]]:
    missing = []
    if registry.autoencoder_model is None:
        missing.append("models/autoencoder_model.keras")
    if registry.autoencoder_scaler is None:
        missing.append("models/autoencoder_scaler.pkl")
    threshold = registry.anomaly_threshold
    if threshold is None:
        missing.append("models/model_metadata.json (anomaly_threshold)")
    if missing:
        raise ArtifactMissingError(
            "Anomaly detection module is awaiting required model, scaler, or threshold configuration.",
            missing_files=missing,
            required_features=AUTOENCODER_FEATURE_COLUMNS,
            hint="Do not invent an anomaly threshold. Export autoencoder_model.keras, autoencoder_scaler.pkl, and model_metadata.json (containing the 95th-percentile threshold) from Colab.",
        )

    X = df[AUTOENCODER_FEATURE_COLUMNS].astype(float).copy()
    X = X.replace([np.inf, -np.inf], np.nan)
    medians = registry.autoencoder_medians
    for col in AUTOENCODER_FEATURE_COLUMNS:
        if X[col].isna().any():
            fill_val = medians.get(col)
            if fill_val is None:
                raise ArtifactMissingError(
                    f"Missing imputation median for column '{col}' in model_metadata.json.",
                    missing_files=["models/model_metadata.json (imputation_medians)"],
                    required_features=AUTOENCODER_FEATURE_COLUMNS,
                )
            X[col] = X[col].fillna(float(fill_val))

    # Exact notebook preprocessing: log1p(clip(lower=0)) on ALL 7 features -> StandardScaler
    X_log = np.log1p(np.clip(X.to_numpy(), 0.0, None))
    X_scaled = registry.autoencoder_scaler.transform(X_log)
    reconstructed = registry.autoencoder_model.predict(X_scaled, verbose=0)
    errors = np.mean(np.square(X_scaled - reconstructed), axis=1)

    results: List[Dict[str, Any]] = []
    for idx in range(len(X)):
        err = float(errors[idx])
        is_anom = bool(err > threshold)
        cid = int(df.iloc[idx]["Customer ID"]) if "Customer ID" in df.columns and pd.notna(df.iloc[idx]["Customer ID"]) else None
        results.append(
            {
                "customer_id": cid,
                "reconstruction_error": round(err, 6),
                "threshold_used": float(threshold),
                "anomaly_flag": is_anom,
                "classification": "Anomalous" if is_anom else "Normal",
                "feature_order": AUTOENCODER_FEATURE_COLUMNS,
            }
        )
    return results
