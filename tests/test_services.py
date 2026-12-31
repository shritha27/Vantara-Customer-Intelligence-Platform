import io
import numpy as np
import pandas as pd
import pytest

from app.core.config import AUTOENCODER_FEATURE_COLUMNS, SEGMENTATION_FEATURE_COLUMNS
from app.database.init_db import seed_from_exports
from app.database.session import SessionLocal
from app.services.model_registry import registry
from app.services.prediction_service import (
    predict_anomaly_df,
    predict_churn_df,
    predict_segment_df,
)


def test_mocked_churn_prediction_and_order(monkeypatch):
    captured = {}

    class FakeXGB:
        def predict_proba(self, X):
            captured["cols"] = list(X.columns)
            return np.array([[0.2, 0.8]])

    monkeypatch.setattr(registry, "churn_model", FakeXGB())
    df = pd.DataFrame(
        [
            {
                "Customer ID": 12737,
                "Recency": 350,
                "Frequency": 2,
                "Monetary": 400.0,
                "Avg_Order_Value": 200.0,
                "Unique_Products": 12,
                "Total_Quantity": 150,
            }
        ]
    )
    out = predict_churn_df(df, include_shap=False)[0]
    assert captured["cols"] == [
        "Recency",
        "Frequency",
        "Monetary",
        "Avg_Order_Value",
        "Unique_Products",
        "Total_Quantity",
    ]
    assert out["churn_probability"] == pytest.approx(0.8)
    assert out["predicted_churn"] == 1
    assert out["risk_category"] == "High Risk"


def test_mocked_kmeans_log1p_exact_preprocessing(monkeypatch):
    seen = {}

    class FakeScaler:
        def transform(self, X):
            seen["X"] = X.copy()
            return X.to_numpy()

    class FakeKMeans:
        def predict(self, X):
            return np.array([0])

    monkeypatch.setattr(registry, "segmentation_scaler", FakeScaler())
    monkeypatch.setattr(registry, "kmeans_model", FakeKMeans())
    df = pd.DataFrame(
        [{"Recency": 50.0, "Frequency": 5.0, "Monetary": 1000.0, "Avg_Order_Value": 200.0}]
    )
    out = predict_segment_df(df)[0]
    assert list(seen["X"].columns) == SEGMENTATION_FEATURE_COLUMNS
    # Recency must stay raw; Freq, Monetary, Avg_Order_Value must be log1p
    assert seen["X"].iloc[0]["Recency"] == pytest.approx(50.0)
    assert seen["X"].iloc[0]["Frequency"] == pytest.approx(np.log1p(5.0))
    assert seen["X"].iloc[0]["Monetary"] == pytest.approx(np.log1p(1000.0))
    assert seen["X"].iloc[0]["Avg_Order_Value"] == pytest.approx(np.log1p(200.0))
    assert out["kmeans_cluster"] == 0
    assert out["customer_segment"] == "High-Value Active Customers"


def test_mocked_autoencoder_mse_threshold(monkeypatch):
    class FakeAEScaler:
        def transform(self, X):
            return X

    class FakeAEModel:
        def predict(self, X, verbose=0):
            # Shift every feature by +1.0 -> MSE = 1.0 > 0.47747
            return X + 1.0

    monkeypatch.setattr(registry, "autoencoder_scaler", FakeAEScaler())
    monkeypatch.setattr(registry, "autoencoder_model", FakeAEModel())
    monkeypatch.setattr(
        registry,
        "metadata",
        {
            "models": {
                "anomaly_autoencoder": {
                    "anomaly_threshold": 0.47746984277037074,
                    "imputation_medians": {c: 1.0 for c in AUTOENCODER_FEATURE_COLUMNS},
                }
            }
        },
    )
    df = pd.DataFrame(
        [
            {
                "Recency": 10.0,
                "Frequency": 2.0,
                "Monetary": 300.0,
                "Avg_Order_Value": 150.0,
                "Avg_Basket_Size": 20.0,
                "Unique_Products": 8.0,
                "Return_Rate": 0.0,
            }
        ]
    )
    out = predict_anomaly_df(df)[0]
    assert out["reconstruction_error"] == pytest.approx(1.0)
    assert out["anomaly_flag"] is True
    assert out["classification"] == "Anomalous"


def test_database_seeding_and_customer_endpoints(tmp_path, client):
    data_dir = tmp_path / "data"
    results_dir = tmp_path / "results"
    data_dir.mkdir()
    results_dir.mkdir()

    pd.DataFrame(
        [
            {
                "Customer ID": 12347,
                "Recency": 2,
                "Frequency": 8,
                "Monetary": 4921.53,
                "Historical_CLV": 4921.53,
                "Total_Orders": 8,
                "Avg_Order_Value": 615.19,
                "Avg_Basket_Size": 370.88,
                "Total_Purchased_Quantity": 2967,
                "Total_Returned_Quantity": 0,
                "Return_Rate": 0.0,
                "Unique_Products": 126,
                "Seasonal_Concentration": 0.58,
                "Engagement_Score": 88.6,
            }
        ]
    ).to_csv(data_dir / "customer_features_exploratory.csv", index=False)

    pd.DataFrame(
        [
            {
                "Customer ID": 12347,
                "KMeans_Cluster": 0,
                "Customer_Segment": "High-Value Active Customers",
                "DBSCAN_Cluster": 0,
                "GMM_Cluster": 1,
            }
        ]
    ).to_csv(results_dir / "final_customer_segments.csv", index=False)

    pd.DataFrame(
        [
            {
                "KMeans_Cluster": 0,
                "Customer_Segment": "High-Value Active Customers",
                "Customer_Count": 1,
                "Customer_Percentage": 100.0,
                "Avg_Recency": 2.0,
                "Avg_Frequency": 8.0,
                "Avg_Monetary": 4921.53,
                "Avg_Order_Value": 615.19,
            }
        ]
    ).to_csv(results_dir / "segment_profiles_fixed.csv", index=False)

    pd.DataFrame(
        [{"Customer ID": 12347, "Reconstruction_Error": 0.12, "Anomaly_Flag": 0}]
    ).to_csv(results_dir / "autoencoder_anomaly_results.csv", index=False)

    pd.DataFrame(
        [{"Month": "2011-09", "Revenue": 100000.0, "Invoices": 100, "Active_Customers": 80}]
    ).to_csv(data_dir / "eda_monthly_revenue.csv", index=False)

    pd.DataFrame(
        [{"Country": "United Kingdom", "Revenue": 100000.0, "Invoices": 100, "Customers": 80}]
    ).to_csv(data_dir / "eda_country_revenue.csv", index=False)

    db = SessionLocal()
    try:
        seeded = seed_from_exports(db, data_dir, results_dir)
    finally:
        db.close()

    assert seeded["customers"] == 1
    assert seeded["segments"] == 1
    assert seeded["anomalies"] == 1

    list_res = client.get("/api/customers?search=12347")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    detail_res = client.get("/api/customers/12347")
    assert detail_res.status_code == 200
    assert detail_res.json()["segment"]["kmeans_cluster"] == 0

    seg_res = client.get("/api/segments/0")
    assert seg_res.status_code == 200
    assert len(seg_res.json()["sample_customers"]) == 1

    exp_res = client.get("/api/customers/export")
    assert exp_res.status_code == 200
    assert b"12347" in exp_res.content

    dash_res = client.get("/api/dashboard/summary")
    assert dash_res.status_code == 200
    assert dash_res.json()["has_live_customer_db"] is True


def test_csv_batch_error_handling(client):
    res = client.post(
        "/api/predict/churn/batch",
        files={"file": ("missing_cols.csv", io.BytesIO(b"Customer ID,Recency\n1,10\n"), "text/csv")},
    )
    assert res.status_code == 400
    assert res.json()["code"] == "INVALID_INPUT_DATA"
    assert "Frequency" in res.json()["details"]["missing_columns"]


def test_customer_not_found_404(client):
    res = client.get("/api/customers/99999999")
    assert res.status_code == 404
