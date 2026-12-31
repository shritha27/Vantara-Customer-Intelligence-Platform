from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.models import Customer, CustomerFeature, CustomerSegment, SegmentDefinition
from app.database.session import get_db
from app.services.analytics_service import load_verified_notebook_metrics
from app.services.model_registry import registry

router = APIRouter(prefix="/api/segments", tags=["Segmentation"])


@router.get("")
def list_segments(db: Session = Depends(get_db)):
    nb = load_verified_notebook_metrics()
    seg_meta = nb.get("segmentation", {})
    defs = db.query(SegmentDefinition).order_by(SegmentDefinition.cluster_id).all()

    if defs:
        segments = [
            {
                "cluster_id": d.cluster_id,
                "name": d.name,
                "description": d.description
                or next(
                    (p.get("description") for p in seg_meta.get("profiles", []) if p["cluster_id"] == d.cluster_id),
                    "",
                ),
                "customer_count": d.customer_count,
                "customer_percentage": d.customer_percentage,
                "avg_recency": d.avg_recency,
                "avg_frequency": d.avg_frequency,
                "avg_monetary": d.avg_monetary,
                "avg_order_value": d.avg_order_value,
                "estimated_total_revenue": round(d.customer_count * d.avg_monetary, 2),
                "source": d.source,
            }
            for d in defs
        ]
        source = "database_seeded_csv"
    else:
        segments = seg_meta.get("profiles", [])
        source = "notebook_verified_outputs"

    return {
        "source": source,
        "selected_algorithm": seg_meta.get("selected_algorithm", "K-Means"),
        "selected_k": seg_meta.get("selected_k", 2),
        "silhouette_score": seg_meta.get("silhouette_score"),
        "davies_bouldin_score": seg_meta.get("davies_bouldin_score"),
        "comparison": seg_meta.get("comparison", []),
        "kmeans_k_sweep": seg_meta.get("kmeans_k_sweep", []),
        "live_assignment_ready": registry.get_status()["capabilities"]["live_segmentation"],
        "segments": segments,
    }


@router.get("/{segment_id}")
def get_segment_detail(
    segment_id: int,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    nb = load_verified_notebook_metrics()
    seg_meta = nb.get("segmentation", {})
    profile = next(
        (p for p in seg_meta.get("profiles", []) if p["cluster_id"] == segment_id),
        None,
    )
    db_def = db.query(SegmentDefinition).filter(SegmentDefinition.cluster_id == segment_id).first()
    if not profile and not db_def:
        raise HTTPException(status_code=404, detail=f"Segment {segment_id} not found.")

    rows = (
        db.query(Customer, CustomerFeature, CustomerSegment)
        .join(CustomerFeature, Customer.customer_id == CustomerFeature.customer_id)
        .join(CustomerSegment, Customer.customer_id == CustomerSegment.customer_id)
        .filter(CustomerSegment.kmeans_cluster == segment_id)
        .order_by(CustomerFeature.monetary.desc())
        .limit(limit)
        .all()
    )

    customers = [
        {
            "customer_id": c.customer_id,
            "recency": round(f.recency, 2),
            "frequency": int(f.frequency),
            "monetary": round(f.monetary, 2),
            "avg_order_value": round(f.avg_order_value, 2),
            "customer_segment": s.customer_segment,
        }
        for c, f, s in rows
    ]

    return {
        "cluster_id": segment_id,
        "profile": {
            "name": db_def.name if db_def else profile["name"],
            "description": profile["description"] if profile else "",
            "customer_count": db_def.customer_count if db_def else profile["customer_count"],
            "customer_percentage": db_def.customer_percentage if db_def else profile["customer_percentage"],
            "avg_recency": db_def.avg_recency if db_def else profile["avg_recency"],
            "avg_frequency": db_def.avg_frequency if db_def else profile["avg_frequency"],
            "avg_monetary": db_def.avg_monetary if db_def else profile["avg_monetary"],
            "avg_order_value": db_def.avg_order_value if db_def else profile["avg_order_value"],
        },
        "has_live_customers": len(customers) > 0,
        "sample_customers": customers,
    }
