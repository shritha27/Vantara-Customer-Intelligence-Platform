from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database.models import (
    AnomalyResult,
    Customer,
    CustomerFeature,
    CustomerSegment,
    EdaCountryRevenue,
    EdaMonthlyRevenue,
    SegmentDefinition,
)
from app.database.session import get_db
from app.services.analytics_service import load_verified_notebook_metrics
from app.services.model_registry import registry

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db)):
    nb = load_verified_notebook_metrics()
    ds = nb.get("dataset_summary", {})
    seg_meta = nb.get("segmentation", {})
    anom_meta = nb.get("anomaly_detection", {})

    customer_count_db = db.query(func.count(Customer.customer_id)).scalar() or 0
    has_live_db = customer_count_db > 0

    if has_live_db:
        total_revenue = float(db.query(func.coalesce(func.sum(CustomerFeature.monetary), 0.0)).scalar() or 0.0)
        avg_order_value = float(db.query(func.coalesce(func.avg(CustomerFeature.avg_order_value), 0.0)).scalar() or 0.0)
        pit_churn_pos = db.query(func.count(CustomerFeature.id)).filter(CustomerFeature.actual_churn_90d == 1).scalar() or 0
        pit_churn_neg = db.query(func.count(CustomerFeature.id)).filter(CustomerFeature.actual_churn_90d == 0).scalar() or 0
        anomaly_count = db.query(func.count(AnomalyResult.id)).filter(AnomalyResult.anomaly_flag.is_(True)).scalar() or 0
        seg_defs = db.query(SegmentDefinition).order_by(SegmentDefinition.cluster_id).all()
        segment_cards = [
            {
                "cluster_id": s.cluster_id,
                "name": s.name,
                "customer_count": s.customer_count,
                "customer_percentage": s.customer_percentage,
                "avg_recency": s.avg_recency,
                "avg_frequency": s.avg_frequency,
                "avg_monetary": s.avg_monetary,
                "avg_order_value": s.avg_order_value,
                "estimated_total_revenue": round(s.customer_count * s.avg_monetary, 2),
                "source": "database_seeded_csv",
            }
            for s in seg_defs
        ]
        # Prefer notebook global invoice AOV if exact transaction table not loaded
        if ds.get("average_order_value"):
            avg_order_value = float(ds["average_order_value"])
        data_source = "database_seeded_csv"
    else:
        total_revenue = float(ds.get("total_revenue", 0.0))
        avg_order_value = float(ds.get("average_order_value", 0.0))
        pit_churn_pos = int(ds.get("churn_positive_count", 0))
        pit_churn_neg = int(ds.get("churn_negative_count", 0))
        anomaly_count = int(anom_meta.get("anomaly_count", 0))
        segment_cards = seg_meta.get("profiles", [])
        data_source = "notebook_verified_outputs"

    monthly_rows = db.query(EdaMonthlyRevenue).order_by(EdaMonthlyRevenue.month).all()
    country_rows = (
        db.query(EdaCountryRevenue)
        .order_by(EdaCountryRevenue.revenue.desc())
        .limit(10)
        .all()
    )

    total_customers = customer_count_db if has_live_db else int(ds.get("unique_customers_full", 0))
    active_segment = next((s for s in segment_cards if s.get("cluster_id") == 0), None)
    at_risk_segment = next((s for s in segment_cards if s.get("cluster_id") == 1), None)

    return {
        "data_source": data_source,
        "has_live_customer_db": has_live_db,
        "capabilities": registry.get_status()["capabilities"],
        "dates": nb.get("dates", {}),
        "kpis": {
            "total_customers": {
                "value": total_customers,
                "label": "Total Customers",
                "type": "historical",
                "subtitle": "Unique cleaned customers (Online Retail II)",
            },
            "total_revenue": {
                "value": round(total_revenue, 2),
                "label": "Total Revenue",
                "type": "historical",
                "subtitle": "Cleaned positive transactions (2009–2011)",
            },
            "average_order_value": {
                "value": round(avg_order_value, 2),
                "label": "Average Order Value",
                "type": "historical",
                "subtitle": "Mean revenue per unique invoice",
            },
            "high_risk_customers": {
                "value": pit_churn_pos,
                "label": "Churned (90D Proxy)",
                "type": "historical_target",
                "subtitle": f"Of {pit_churn_pos + pit_churn_neg:,} point-in-time customers with no purchase in 90D window",
            },
            "active_customers": {
                "value": active_segment["customer_count"] if active_segment else pit_churn_neg,
                "label": "Active High-Value",
                "type": "model_segment",
                "subtitle": "K-Means Cluster 0 (High-Value Active Customers)",
            },
            "customer_segments": {
                "value": len(segment_cards) if segment_cards else seg_meta.get("selected_k", 0),
                "label": "Customer Segments",
                "type": "model_segment",
                "subtitle": f"K-Means optimal K={seg_meta.get('selected_k', 2)} (Silhouette {seg_meta.get('silhouette_score', 0):.3f})",
            },
        },
        "churn_distribution": [
            {"name": "90D No-Purchase (Churn=1)", "count": pit_churn_pos, "percentage": round(pit_churn_pos / max(pit_churn_pos + pit_churn_neg, 1) * 100, 2)},
            {"name": "90D Repeat Buyer (Churn=0)", "count": pit_churn_neg, "percentage": round(pit_churn_neg / max(pit_churn_pos + pit_churn_neg, 1) * 100, 2)},
        ],
        "segments": segment_cards,
        "at_risk_segment_count": at_risk_segment["customer_count"] if at_risk_segment else 0,
        "anomaly_summary": {
            "anomaly_count": anomaly_count,
            "total_evaluated": anom_meta.get("total_customers", 0),
            "threshold_value": anom_meta.get("threshold_value"),
            "threshold_percentile": anom_meta.get("threshold_percentile", 95),
            "module_ready": registry.get_status()["capabilities"]["anomaly_detection"],
        },
        "monthly_revenue": [
            {
                "month": r.month,
                "revenue": round(r.revenue, 2),
                "invoices": r.invoices,
                "active_customers": r.active_customers,
            }
            for r in monthly_rows
        ],
        "top_countries": [
            {
                "country": r.country,
                "revenue": round(r.revenue, 2),
                "invoices": r.invoices,
                "customers": r.customers,
            }
            for r in country_rows
        ],
        "highlights": {
            "best_churn_model": "XGBoost",
            "best_churn_roc_auc": 0.803954,
            "best_clv_model": "Corrected Two-Stage 90-Day Revenue",
            "best_clv_r2": 0.6112,
        },
        "product_recommendations": {
            "status": "planned_future_enhancement",
            "implemented": False,
            "note": "No recommendation model exists in Vantara_Final.ipynb. Planned for a future release.",
        },
    }
