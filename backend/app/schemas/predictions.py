from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ChurnInput(BaseModel):
    customer_id: Optional[int] = None
    Recency: float = Field(..., ge=0, description="Days since last purchase at cutoff")
    Frequency: float = Field(..., gt=0, description="Number of unique invoices")
    Monetary: float = Field(..., ge=0, description="Total historical revenue")
    Avg_Order_Value: float = Field(..., ge=0, description="Average revenue per invoice")
    Unique_Products: float = Field(..., ge=1, description="Distinct StockCode count")
    Total_Quantity: float = Field(..., ge=1, description="Total purchased item quantity")


class ChurnPredictionResponse(BaseModel):
    customer_id: Optional[int] = None
    model_name: str
    churn_probability: float
    predicted_churn: int
    risk_category: str
    thresholds_used: Dict[str, float]
    feature_order: List[str]
    proxy_notice: str = (
        "Estimates the historical 90-day no-purchase churn proxy defined in "
        "Vantara_Final.ipynb; does not guarantee future customer behaviour."
    )
    explanation: Optional[List[Dict[str, Any]]] = None


class ClvInput(ChurnInput):
    pass


class ClvPredictionResponse(BaseModel):
    customer_id: Optional[int] = None
    purchase_probability: float
    expected_spending_conditional: float
    predicted_revenue_90d: float
    stage1_model: str
    stage2_model: str
    feature_order: List[str]
    terminology_notice: str = (
        "Predicted 90-Day Revenue is a 90-day future revenue proxy, "
        "not true long-term Customer Lifetime Value (CLV)."
    )


class SegmentInput(BaseModel):
    customer_id: Optional[int] = None
    Recency: float = Field(..., ge=0)
    Frequency: float = Field(..., gt=0)
    Monetary: float = Field(..., ge=0)
    Avg_Order_Value: float = Field(..., ge=0)


class SegmentPredictionResponse(BaseModel):
    customer_id: Optional[int] = None
    kmeans_cluster: int
    customer_segment: str
    feature_order: List[str]
    log1p_applied_to: List[str]


class AnomalyInput(BaseModel):
    customer_id: Optional[int] = None
    Recency: float = Field(..., ge=0)
    Frequency: float = Field(..., gt=0)
    Monetary: float = Field(..., ge=0)
    Avg_Order_Value: float = Field(..., ge=0)
    Avg_Basket_Size: float = Field(..., ge=0)
    Unique_Products: float = Field(..., ge=1)
    Return_Rate: float = Field(..., ge=0)


class AnomalyPredictionResponse(BaseModel):
    customer_id: Optional[int] = None
    reconstruction_error: float
    threshold_used: float
    anomaly_flag: bool
    classification: str
    feature_order: List[str]


class RiskThresholdUpdate(BaseModel):
    low_max: float = Field(..., gt=0.0, lt=1.0)
    medium_max: float = Field(..., gt=0.0, lt=1.0)
