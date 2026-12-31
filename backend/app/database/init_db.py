from __future__ import annotations

import logging
from pathlib import Path

import pandas as pd
from sqlalchemy.orm import Session

from app.core.config import SEGMENT_LABELS, get_settings
from app.database.models import (
    AnomalyResult,
    Customer,
    CustomerFeature,
    CustomerMonthlySequence,
    CustomerSegment,
    EdaCountryRevenue,
    EdaMonthlyRevenue,
    SegmentDefinition,
)
from app.database.session import Base, SessionLocal, engine

logger = logging.getLogger("vantara.database")


def _safe_float(val, default=None):
    if pd.isna(val):
        return default
    return float(val)


def _safe_int(val, default=None):
    if pd.isna(val):
        return default
    return int(val)


def init_database(seed_if_available: bool = True) -> dict:
    """Create database tables and idempotently ingest any exported CSV artifacts."""
    Base.metadata.create_all(bind=engine)
    summary = {"tables_created": True, "seeded": {}}
    if not seed_if_available:
        return summary

    settings = get_settings()
    data_dir = settings.resolved_data_dir
    results_dir = settings.resolved_results_dir

    db = SessionLocal()
    try:
        summary["seeded"] = seed_from_exports(db, data_dir, results_dir)
    except Exception:
        db.rollback()
        logger.exception("Failed seeding database from exported CSVs")
        raise
    finally:
        db.close()
    return summary


def seed_from_exports(db: Session, data_dir: Path, results_dir: Path) -> dict:
    seeded = {
        "customers": 0,
        "segments": 0,
        "segment_definitions": 0,
        "anomalies": 0,
        "monthly_sequences": 0,
        "eda_monthly": 0,
        "eda_country": 0,
    }

    rfm_path = data_dir / "customer_features_exploratory.csv"
    pit_churn_path = data_dir / "churn_model_dataset.csv"
    pit_clv_path = data_dir / "clv_model_dataset.csv"
    seg_path = results_dir / "final_customer_segments.csv"
    seg_prof_path = results_dir / "segment_profiles_fixed.csv"
    anomaly_path = results_dir / "autoencoder_anomaly_results.csv"
    seq_raw_path = data_dir / "lstm_sequences_raw.csv"
    eda_monthly_path = data_dir / "eda_monthly_revenue.csv"
    eda_country_path = data_dir / "eda_country_revenue.csv"

    # 1. Customers & Features (only if table is empty and CSV exists)
    if db.query(Customer).count() == 0 and rfm_path.exists():
        logger.info("Seeding customers and features from %s", rfm_path)
        rfm_df = pd.read_csv(rfm_path)

        pit_churn_map = {}
        if pit_churn_path.exists():
            pit_df = pd.read_csv(pit_churn_path)
            for row in pit_df.to_dict(orient="records"):
                pit_churn_map[int(row["Customer ID"])] = row

        pit_clv_map = {}
        if pit_clv_path.exists():
            clv_df = pd.read_csv(pit_clv_path)
            for row in clv_df.to_dict(orient="records"):
                pit_clv_map[int(row["Customer ID"])] = row

        customers = []
        features = []
        for row in rfm_df.to_dict(orient="records"):
            cid = int(row["Customer ID"])
            pit_c = pit_churn_map.get(cid, {})
            pit_v = pit_clv_map.get(cid, {})
            customers.append(Customer(customer_id=cid, dataset_scope="full_history"))
            features.append(
                CustomerFeature(
                    customer_id=cid,
                    recency=_safe_float(row.get("Recency"), 0.0),
                    frequency=_safe_float(row.get("Frequency"), 0.0),
                    monetary=_safe_float(row.get("Monetary"), 0.0),
                    historical_clv=_safe_float(row.get("Historical_CLV")),
                    total_orders=_safe_float(row.get("Total_Orders")),
                    avg_order_value=_safe_float(row.get("Avg_Order_Value"), 0.0),
                    avg_basket_size=_safe_float(row.get("Avg_Basket_Size")),
                    total_quantity=_safe_float(row.get("Total_Purchased_Quantity")),
                    unique_products=_safe_float(row.get("Unique_Products")),
                    avg_days_between_purchases=_safe_float(row.get("Avg_Days_Between_Purchases")),
                    purchase_gap_variance=_safe_float(row.get("Purchase_Gap_Variance")),
                    purchase_trend_slope=_safe_float(row.get("Purchase_Trend_Slope")),
                    total_purchased_quantity=_safe_float(row.get("Total_Purchased_Quantity")),
                    total_returned_quantity=_safe_float(row.get("Total_Returned_Quantity")),
                    return_rate=_safe_float(row.get("Return_Rate")),
                    seasonal_concentration=_safe_float(row.get("Seasonal_Concentration")),
                    recency_score=_safe_float(row.get("Recency_Score")),
                    frequency_score=_safe_float(row.get("Frequency_Score")),
                    monetary_score=_safe_float(row.get("Monetary_Score")),
                    engagement_score=_safe_float(row.get("Engagement_Score")),
                    pit_recency=_safe_float(pit_c.get("Recency")),
                    pit_frequency=_safe_float(pit_c.get("Frequency")),
                    pit_monetary=_safe_float(pit_c.get("Monetary")),
                    pit_avg_order_value=_safe_float(pit_c.get("Avg_Order_Value")),
                    pit_unique_products=_safe_float(pit_c.get("Unique_Products")),
                    pit_total_quantity=_safe_float(pit_c.get("Total_Quantity")),
                    actual_churn_90d=_safe_int(pit_c.get("Churn")),
                    actual_future_revenue_90d=_safe_float(pit_v.get("Future_CLV_90D")),
                )
            )
        db.bulk_save_objects(customers)
        db.bulk_save_objects(features)
        db.commit()
        seeded["customers"] = len(customers)

    # 2. Segment definitions
    if db.query(SegmentDefinition).count() == 0 and seg_prof_path.exists():
        prof_df = pd.read_csv(seg_prof_path)
        defs = []
        for idx, row in prof_df.iterrows():
            cid = _safe_int(row.get("KMeans_Cluster"), int(idx))
            name = str(row.get("Customer_Segment") or SEGMENT_LABELS.get(cid, f"Cluster {cid}"))
            defs.append(
                SegmentDefinition(
                    cluster_id=cid,
                    name=name,
                    customer_count=_safe_int(row.get("Customer_Count"), 0),
                    customer_percentage=_safe_float(row.get("Customer_Percentage"), 0.0),
                    avg_recency=_safe_float(row.get("Avg_Recency"), 0.0),
                    avg_frequency=_safe_float(row.get("Avg_Frequency"), 0.0),
                    avg_monetary=_safe_float(row.get("Avg_Monetary"), 0.0),
                    avg_order_value=_safe_float(row.get("Avg_Order_Value"), 0.0),
                    source="segment_profiles_fixed.csv",
                )
            )
        db.bulk_save_objects(defs)
        db.commit()
        seeded["segment_definitions"] = len(defs)

    # 3. Customer segment assignments
    if (
        db.query(CustomerSegment).count() == 0
        and db.query(Customer).count() > 0
        and seg_path.exists()
    ):
        existing_ids = {r[0] for r in db.query(Customer.customer_id).all()}
        seg_df = pd.read_csv(seg_path)
        segs = []
        for row in seg_df.to_dict(orient="records"):
            cid = int(row["Customer ID"])
            if cid not in existing_ids:
                continue
            cluster = int(row["KMeans_Cluster"])
            segs.append(
                CustomerSegment(
                    customer_id=cid,
                    kmeans_cluster=cluster,
                    customer_segment=str(
                        row.get("Customer_Segment") or SEGMENT_LABELS.get(cluster, f"Cluster {cluster}")
                    ),
                    dbscan_cluster=_safe_int(row.get("DBSCAN_Cluster")),
                    gmm_cluster=_safe_int(row.get("GMM_Cluster")),
                )
            )
        db.bulk_save_objects(segs)
        db.commit()
        seeded["segments"] = len(segs)

    # 4. Anomaly results
    if (
        db.query(AnomalyResult).count() == 0
        and db.query(Customer).count() > 0
        and anomaly_path.exists()
    ):
        existing_ids = {r[0] for r in db.query(Customer.customer_id).all()}
        anom_df = pd.read_csv(anomaly_path)
        # Derive exact threshold from notebook metadata or saved flag boundary (no invention)
        settings = get_settings()
        meta_path = settings.resolved_models_dir / "model_metadata.json"
        threshold = None
        if meta_path.exists():
            import json
            with open(meta_path, encoding="utf-8") as f:
                meta = json.load(f)
            threshold = meta.get("models", {}).get("anomaly_autoencoder", {}).get("anomaly_threshold")
        if threshold is None:
            # Read exact saved threshold value from notebook verified json only if present
            nb_json = settings.resolved_results_dir / "notebook_verified_metrics.json"
            if nb_json.exists():
                import json
                with open(nb_json, encoding="utf-8") as f:
                    nb_data = json.load(f)
                threshold = nb_data.get("anomaly_detection", {}).get("threshold_value")
        if threshold is not None:
            anoms = []
            for row in anom_df.to_dict(orient="records"):
                cid = int(row["Customer ID"])
                if cid not in existing_ids:
                    continue
                anoms.append(
                    AnomalyResult(
                        customer_id=cid,
                        reconstruction_error=float(row["Reconstruction_Error"]),
                        anomaly_flag=bool(int(row["Anomaly_Flag"])),
                        threshold_used=float(threshold),
                    )
                )
            db.bulk_save_objects(anoms)
            db.commit()
            seeded["anomalies"] = len(anoms)

    # 5. Monthly sequences (raw invoice counts for UI sparklines & LSTM)
    if db.query(CustomerMonthlySequence).count() == 0 and seq_raw_path.exists():
        seq_df = pd.read_csv(seq_raw_path)
        month_cols = [c for c in seq_df.columns if c != "Customer ID"]
        objs = []
        for row in seq_df.to_dict(orient="records"):
            cid = int(row["Customer ID"])
            for m in month_cols:
                cnt = int(row[m])
                if cnt > 0:
                    objs.append(
                        CustomerMonthlySequence(
                            customer_id=cid, year_month=m, invoice_count=cnt
                        )
                    )
        db.bulk_save_objects(objs)
        db.commit()
        seeded["monthly_sequences"] = len(objs)

    # 6. EDA Monthly Revenue
    if db.query(EdaMonthlyRevenue).count() == 0 and eda_monthly_path.exists():
        m_df = pd.read_csv(eda_monthly_path)
        objs = [
            EdaMonthlyRevenue(
                month=str(r["Month"]),
                revenue=float(r["Revenue"]),
                invoices=_safe_int(r.get("Invoices")),
                active_customers=_safe_int(r.get("Active_Customers")),
            )
            for r in m_df.to_dict(orient="records")
        ]
        db.bulk_save_objects(objs)
        db.commit()
        seeded["eda_monthly"] = len(objs)

    # 7. EDA Country Revenue
    if db.query(EdaCountryRevenue).count() == 0 and eda_country_path.exists():
        c_df = pd.read_csv(eda_country_path)
        objs = [
            EdaCountryRevenue(
                country=str(r["Country"]),
                revenue=float(r["Revenue"]),
                invoices=_safe_int(r.get("Invoices")),
                customers=_safe_int(r.get("Customers")),
            )
            for r in c_df.to_dict(orient="records")
        ]
        db.bulk_save_objects(objs)
        db.commit()
        seeded["eda_country"] = len(objs)

    return seeded


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print(init_database(seed_if_available=True))
