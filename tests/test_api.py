import io

import numpy as np
import pytest

from app.core.config import (
    AUTOENCODER_FEATURE_COLUMNS,
    CHURN_FEATURE_COLUMNS,
    CLV_FEATURE_COLUMNS,
    SEGMENTATION_FEATURE_COLUMNS,
)
from app.services.model_registry import registry
from app.services.prediction_service import classify_churn_risk


def test_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["database"]["connected"] is True
    assert "artifacts" in body
    assert "capabilities" in body
    assert body["capabilities"]["product_recommendations"] is False


def test_dashboard_summary(client):
    res = client.get("/api/dashboard/summary")
    assert res.status_code == 200
    body = res.json()
    assert body["kpis"]["total_customers"]["value"] == 5878
    assert round(body["kpis"]["total_revenue"]["value"], 2) == 17374804.27
    assert body["product_recommendations"]["implemented"] is False


def test_model_performance_verified_metrics(client):
    res = client.get("/api/models/performance")
    assert res.status_code == 200
    body = res.json()
    xgb = next(m for m in body["churn_models"] if m["model"] == "XGBoost")
    assert round(xgb["roc_auc"], 3) == 0.804
    clv = next(m for m in body["clv_models"] if m["is_selected"])
    assert round(clv["r2"], 3) == 0.611
    assert len(body["churn_models"]) == 8


def test_exact_feature_order_constants():
    assert CHURN_FEATURE_COLUMNS == [
        "Recency",
        "Frequency",
        "Monetary",
        "Avg_Order_Value",
        "Unique_Products",
        "Total_Quantity",
    ]
    assert CLV_FEATURE_COLUMNS == CHURN_FEATURE_COLUMNS
    assert SEGMENTATION_FEATURE_COLUMNS == [
        "Recency",
        "Frequency",
        "Monetary",
        "Avg_Order_Value",
    ]
    assert AUTOENCODER_FEATURE_COLUMNS == [
        "Recency",
        "Frequency",
        "Monetary",
        "Avg_Order_Value",
        "Avg_Basket_Size",
        "Unique_Products",
        "Return_Rate",
    ]


def test_risk_thresholds():
    assert classify_churn_risk(0.20, 0.35, 0.65) == "Low Risk"
    assert classify_churn_risk(0.50, 0.35, 0.65) == "Medium Risk"
    assert classify_churn_risk(0.80, 0.35, 0.65) == "High Risk"


def test_customers_empty_db_is_honest(client):
    res = client.get("/api/customers")
    assert res.status_code == 200
    body = res.json()
    assert body["items"] == []
    assert "notice" in body


def test_segments_endpoint(client):
    res = client.get("/api/segments")
    assert res.status_code == 200
    body = res.json()
    assert body["selected_k"] == 2
    names = {s["name"] for s in body["segments"]}
    assert names == {"High-Value Active Customers", "Low-Value At-Risk Customers"}


def test_churn_prediction_missing_artifact_returns_503_or_valid(client):
    payload = {
        "customer_id": 12347,
        "Recency": 39,
        "Frequency": 6,
        "Monetary": 3402.39,
        "Avg_Order_Value": 567.07,
        "Unique_Products": 107,
        "Total_Quantity": 2099,
    }
    res = client.post("/api/predict/churn", json=payload)
    if registry.churn_model is None:
        assert res.status_code == 503
        assert res.json()["code"] == "ARTIFACT_MISSING"
        assert "models/final_churn_model.pkl" in res.json()["missing_files"]
    else:
        assert res.status_code == 200
        assert 0.0 <= res.json()["churn_probability"] <= 1.0


def test_clv_prediction_missing_artifact_returns_503_or_valid(client):
    payload = {
        "Recency": 39,
        "Frequency": 6,
        "Monetary": 3402.39,
        "Avg_Order_Value": 567.07,
        "Unique_Products": 107,
        "Total_Quantity": 2099,
    }
    res = client.post("/api/predict/clv", json=payload)
    if registry.clv_purchase_model is None or registry.clv_spending_model is None:
        assert res.status_code == 503
        assert res.json()["code"] == "ARTIFACT_MISSING"
    else:
        assert res.status_code == 200
        assert res.json()["predicted_revenue_90d"] >= 0.0


def test_segment_and_anomaly_missing_artifacts_return_503(client):
    seg_res = client.post(
        "/api/predict/segment",
        json={"Recency": 30, "Frequency": 8, "Monetary": 4200, "Avg_Order_Value": 525},
    )
    if registry.kmeans_model is None or registry.segmentation_scaler is None:
        assert seg_res.status_code == 503

    anom_res = client.post(
        "/api/predict/anomaly",
        json={
            "Recency": 326,
            "Frequency": 12,
            "Monetary": 77556.46,
            "Avg_Order_Value": 6463.04,
            "Avg_Basket_Size": 6190.42,
            "Unique_Products": 27,
            "Return_Rate": 0.9993,
        },
    )
    if registry.autoencoder_model is None or registry.anomaly_threshold is None:
        assert anom_res.status_code == 503


def test_invalid_input_validation_422(client):
    res = client.post(
        "/api/predict/churn",
        json={
            "Recency": -5,  # invalid negative
            "Frequency": 0,  # invalid <= 0
            "Monetary": 100,
            "Avg_Order_Value": 100,
            "Unique_Products": 5,
            "Total_Quantity": 10,
        },
    )
    assert res.status_code == 422


def test_data_explorer_csv_profiling_and_validation(client):
    csv_bytes = (
        "Customer ID,Recency,Frequency,Monetary,Avg_Order_Value,Unique_Products\n"
        "12347,39,6,3402.39,567.07,107\n"
        "12348,158,4,1709.40,427.35,25\n"
    ).encode("utf-8")
    res = client.post(
        "/api/data/profile",
        files={"file": ("sample.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["rows"] == 2
    assert body["model_compatibility"]["churn_prediction"]["compatible"] is False
    assert "Total_Quantity" in body["model_compatibility"]["churn_prediction"]["missing"]
    assert body["model_compatibility"]["kmeans_segmentation"]["compatible"] is True


def test_data_explorer_rejects_non_csv(client):
    res = client.post(
        "/api/data/profile",
        files={"file": ("bad.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert res.status_code == 400
    assert res.json()["code"] == "INVALID_INPUT_DATA"


def test_mocked_two_stage_clv_math(monkeypatch):
    """Verify exact Stage 1 sign-flip (1 - P(Churn=1)) & Stage 2 expm1 math."""
    import pandas as pd
    from app.services.prediction_service import predict_clv_df

    class FakeStage1:
        def predict_proba(self, X):
            # Predicts P(Churn=1) = 0.25 -> P(Purchase) = 0.75
            return np.array([[0.75, 0.25]])

    class FakeStage2:
        def predict(self, X):
            # Predicts log1p(1000)
            return np.array([np.log1p(1000.0)])

    monkeypatch.setattr(registry, "clv_purchase_model", FakeStage1())
    monkeypatch.setattr(registry, "clv_spending_model", FakeStage2())

    df = pd.DataFrame(
        [
            {
                "Recency": 39,
                "Frequency": 6,
                "Monetary": 3402.39,
                "Avg_Order_Value": 567.07,
                "Unique_Products": 107,
                "Total_Quantity": 2099,
            }
        ]
    )
    out = predict_clv_df(df)[0]
    assert out["purchase_probability"] == pytest.approx(0.75, rel=1e-5)
    assert out["expected_spending_conditional"] == pytest.approx(1000.0, rel=1e-4)
    assert out["predicted_revenue_90d"] == pytest.approx(750.0, rel=1e-4)
