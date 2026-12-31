from __future__ import annotations

from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import asc, desc, func
from sqlalchemy.orm import Session

from app.core.config import CHURN_FEATURE_COLUMNS, CLV_FEATURE_COLUMNS, LSTM_SEQUENCE_MONTHS
from app.database.models import (
    AnomalyResult,
    Customer,
    CustomerFeature,
    CustomerMonthlySequence,
    CustomerSegment,
)
from app.database.session import get_db
from app.services.model_registry import registry
from app.services.prediction_service import predict_churn_df, predict_clv_df
from app.utils.csv_utils import dataframe_to_csv_bytes

router = APIRouter(prefix="/api/customers", tags=["Customers"])


def _score_row_if_ready(feat: CustomerFeature):
    churn_prob = None
    risk_category = None
    pred_rev_90d = None
    purchase_prob = None
    expected_spending = None

    pit_ready = all(
        getattr(feat, attr) is not None
        for attr in [
            "pit_recency",
            "pit_frequency",
            "pit_monetary",
            "pit_avg_order_value",
            "pit_unique_products",
            "pit_total_quantity",
        ]
    )

    if pit_ready and (registry.churn_model is not None or (registry.clv_purchase_model is not None and registry.clv_spending_model is not None)):
        row_df = pd.DataFrame(
            [
                {
                    "Customer ID": feat.customer_id,
                    "Recency": feat.pit_recency,
                    "Frequency": feat.pit_frequency,
                    "Monetary": feat.pit_monetary,
                    "Avg_Order_Value": feat.pit_avg_order_value,
                    "Unique_Products": feat.pit_unique_products,
                    "Total_Quantity": feat.pit_total_quantity,
                }
            ]
        )
        if registry.churn_model is not None:
            res = predict_churn_df(row_df[CHURN_FEATURE_COLUMNS + ["Customer ID"]])[0]
            churn_prob = res["churn_probability"]
            risk_category = res["risk_category"]
        if registry.clv_purchase_model is not None and registry.clv_spending_model is not None:
            clv_res = predict_clv_df(row_df[CLV_FEATURE_COLUMNS + ["Customer ID"]])[0]
            purchase_prob = clv_res["purchase_probability"]
            expected_spending = clv_res["expected_spending_conditional"]
            pred_rev_90d = clv_res["predicted_revenue_90d"]

    return churn_prob, risk_category, purchase_prob, expected_spending, pred_rev_90d


def _base_customer_query(db: Session):
    return (
        db.query(Customer, CustomerFeature, CustomerSegment, AnomalyResult)
        .join(CustomerFeature, Customer.customer_id == CustomerFeature.customer_id)
        .outerjoin(CustomerSegment, Customer.customer_id == CustomerSegment.customer_id)
        .outerjoin(AnomalyResult, Customer.customer_id == AnomalyResult.customer_id)
    )


@router.get("")
def list_customers(
    search: Optional[str] = Query(default=None, description="Search by Customer ID"),
    segment: Optional[str] = Query(default=None, description="Filter by Customer Segment label or cluster ID"),
    anomaly_only: bool = Query(default=False),
    churn_target: Optional[int] = Query(default=None, ge=0, le=1),
    sort_by: str = Query(default="monetary"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=200),
    db: Session = Depends(get_db),
):
    total_in_db = db.query(func.count(Customer.customer_id)).scalar() or 0
    if total_in_db == 0:
        return {
            "items": [],
            "total": 0,
            "page": page,
            "page_size": page_size,
            "total_pages": 0,
            "has_live_customer_db": False,
            "notice": (
                "No customer records are loaded in the database yet. Export "
                "customer_features_exploratory.csv (plus optional churn_model_dataset.csv, "
                "clv_model_dataset.csv, final_customer_segments.csv, autoencoder_anomaly_results.csv) "
                "from Colab into data/ and results/, then restart the backend or run init_db."
            ),
        }

    q = _base_customer_query(db)
    if search:
        s = search.strip()
        if s.isdigit():
            q = q.filter(Customer.customer_id == int(s))
        else:
            return {
                "items": [],
                "total": 0,
                "page": page,
                "page_size": page_size,
                "total_pages": 0,
                "has_live_customer_db": True,
                "notice": "Search accepts numeric Customer IDs.",
            }

    if segment:
        if segment.isdigit():
            q = q.filter(CustomerSegment.kmeans_cluster == int(segment))
        else:
            q = q.filter(CustomerSegment.customer_segment == segment)

    if anomaly_only:
        q = q.filter(AnomalyResult.anomaly_flag.is_(True))

    if churn_target is not None:
        q = q.filter(CustomerFeature.actual_churn_90d == churn_target)

    sort_map = {
        "customer_id": Customer.customer_id,
        "recency": CustomerFeature.recency,
        "frequency": CustomerFeature.frequency,
        "monetary": CustomerFeature.monetary,
        "avg_order_value": CustomerFeature.avg_order_value,
        "unique_products": CustomerFeature.unique_products,
        "engagement_score": CustomerFeature.engagement_score,
        "reconstruction_error": AnomalyResult.reconstruction_error,
    }
    col = sort_map.get(sort_by, CustomerFeature.monetary)
    order_fn = desc if sort_dir == "desc" else asc

    total = q.count()
    rows = q.order_by(order_fn(col)).offset((page - 1) * page_size).limit(page_size).all()

    items = []
    for cust, feat, seg, anom in rows:
        churn_prob, risk_cat, p_buy, e_spend, pred_rev = _score_row_if_ready(feat)
        items.append(
            {
                "customer_id": cust.customer_id,
                "recency": round(feat.recency, 2),
                "frequency": int(feat.frequency),
                "monetary": round(feat.monetary, 2),
                "avg_order_value": round(feat.avg_order_value, 2),
                "unique_products": int(feat.unique_products) if feat.unique_products is not None else None,
                "engagement_score": round(feat.engagement_score, 2) if feat.engagement_score is not None else None,
                "return_rate": round(feat.return_rate, 4) if feat.return_rate is not None else None,
                "customer_segment": seg.customer_segment if seg else None,
                "kmeans_cluster": seg.kmeans_cluster if seg else None,
                "anomaly_flag": anom.anomaly_flag if anom else None,
                "reconstruction_error": round(anom.reconstruction_error, 6) if anom else None,
                "actual_churn_90d": feat.actual_churn_90d,
                "actual_future_revenue_90d": round(feat.actual_future_revenue_90d, 2) if feat.actual_future_revenue_90d is not None else None,
                "churn_probability": churn_prob,
                "risk_category": risk_cat,
                "purchase_probability": p_buy,
                "expected_spending_conditional": e_spend,
                "predicted_revenue_90d": pred_rev,
            }
        )

    total_pages = (total + page_size - 1) // page_size
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "has_live_customer_db": True,
        "models_scoring_live": {
            "churn": registry.churn_model is not None,
            "revenue_90d": registry.clv_purchase_model is not None and registry.clv_spending_model is not None,
        },
    }


@router.get("/export")
def export_customers_csv(
    segment: Optional[str] = Query(default=None),
    anomaly_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    q = _base_customer_query(db)
    if segment:
        if segment.isdigit():
            q = q.filter(CustomerSegment.kmeans_cluster == int(segment))
        else:
            q = q.filter(CustomerSegment.customer_segment == segment)
    if anomaly_only:
        q = q.filter(AnomalyResult.anomaly_flag.is_(True))

    rows = q.limit(10000).all()
    if not rows:
        raise HTTPException(status_code=404, detail="No customer rows available to export.")

    records = [
        {
            "Customer ID": c.customer_id,
            "Recency": f.recency,
            "Frequency": f.frequency,
            "Monetary": f.monetary,
            "Avg_Order_Value": f.avg_order_value,
            "Unique_Products": f.unique_products,
            "Engagement_Score": f.engagement_score,
            "Return_Rate": f.return_rate,
            "Customer_Segment": s.customer_segment if s else None,
            "Anomaly_Flag": int(a.anomaly_flag) if a else None,
            "Reconstruction_Error": a.reconstruction_error if a else None,
        }
        for c, f, s, a in rows
    ]
    data = dataframe_to_csv_bytes(pd.DataFrame(records))
    return Response(
        content=data,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="vantara_customers_export.csv"'},
    )


@router.get("/{customer_id}")
def get_customer_detail(customer_id: int, db: Session = Depends(get_db)):
    row = _base_customer_query(db).filter(Customer.customer_id == customer_id).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Customer {customer_id} not found in database.")

    cust, feat, seg, anom = row
    churn_prob, risk_cat, p_buy, e_spend, pred_rev = _score_row_if_ready(feat)

    # Monthly sequence (real exported raw invoice counts only)
    seq_rows = (
        db.query(CustomerMonthlySequence)
        .filter(CustomerMonthlySequence.customer_id == customer_id)
        .all()
    )
    seq_map = {r.year_month: r.invoice_count for r in seq_rows}
    monthly_sequence = (
        [{"month": m, "invoice_count": seq_map.get(m, 0)} for m in LSTM_SEQUENCE_MONTHS]
        if seq_rows
        else []
    )

    shap_local = None
    if (
        registry.churn_model is not None
        and feat.pit_recency is not None
        and feat.pit_total_quantity is not None
    ):
        row_df = pd.DataFrame(
            [
                {
                    "Customer ID": feat.customer_id,
                    "Recency": feat.pit_recency,
                    "Frequency": feat.pit_frequency,
                    "Monetary": feat.pit_monetary,
                    "Avg_Order_Value": feat.pit_avg_order_value,
                    "Unique_Products": feat.pit_unique_products,
                    "Total_Quantity": feat.pit_total_quantity,
                }
            ]
        )
        res = predict_churn_df(row_df, include_shap=True)[0]
        shap_local = res.get("explanation")

    return {
        "customer_id": cust.customer_id,
        "dataset_scope": cust.dataset_scope,
        "features": {
            "recency": feat.recency,
            "frequency": feat.frequency,
            "monetary": feat.monetary,
            "historical_clv": feat.historical_clv,
            "total_orders": feat.total_orders,
            "avg_order_value": feat.avg_order_value,
            "avg_basket_size": feat.avg_basket_size,
            "total_quantity": feat.total_quantity,
            "unique_products": feat.unique_products,
            "avg_days_between_purchases": feat.avg_days_between_purchases,
            "purchase_gap_variance": feat.purchase_gap_variance,
            "purchase_trend_slope": feat.purchase_trend_slope,
            "total_purchased_quantity": feat.total_purchased_quantity,
            "total_returned_quantity": feat.total_returned_quantity,
            "return_rate": feat.return_rate,
            "seasonal_concentration": feat.seasonal_concentration,
            "recency_score": feat.recency_score,
            "frequency_score": feat.frequency_score,
            "monetary_score": feat.monetary_score,
            "engagement_score": feat.engagement_score,
        },
        "point_in_time_snapshot": {
            "cutoff_date": "2011-09-10 12:50:00",
            "actual_churn_90d": feat.actual_churn_90d,
            "actual_future_revenue_90d": feat.actual_future_revenue_90d,
        },
        "segment": {
            "kmeans_cluster": seg.kmeans_cluster,
            "customer_segment": seg.customer_segment,
            "dbscan_cluster": seg.dbscan_cluster,
            "gmm_cluster": seg.gmm_cluster,
        }
        if seg
        else None,
        "anomaly": {
            "reconstruction_error": anom.reconstruction_error,
            "anomaly_flag": anom.anomaly_flag,
            "threshold_used": anom.threshold_used,
        }
        if anom
        else None,
        "predictions": {
            "churn_probability": churn_prob,
            "risk_category": risk_cat,
            "purchase_probability": p_buy,
            "expected_spending_conditional": e_spend,
            "predicted_revenue_90d": pred_rev,
            "shap_explanation": shap_local,
        },
        "monthly_sequence": monthly_sequence,
        "product_recommendations": {
            "status": "planned_future_enhancement",
            "note": "No recommendation model is implemented in Vantara_Final.ipynb.",
        },
    }
