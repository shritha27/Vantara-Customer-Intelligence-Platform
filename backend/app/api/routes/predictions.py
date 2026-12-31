from __future__ import annotations

import json

import pandas as pd
from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.config import (
    AUTOENCODER_FEATURE_COLUMNS,
    CHURN_FEATURE_COLUMNS,
    CLV_FEATURE_COLUMNS,
    SEGMENTATION_FEATURE_COLUMNS,
)
from app.database.models import ChurnPrediction, RevenuePrediction
from app.database.session import get_db
from app.schemas.predictions import (
    AnomalyInput,
    AnomalyPredictionResponse,
    ChurnInput,
    ChurnPredictionResponse,
    ClvInput,
    ClvPredictionResponse,
    SegmentInput,
    SegmentPredictionResponse,
)
from app.services.prediction_service import (
    predict_anomaly_df,
    predict_churn_df,
    predict_clv_df,
    predict_segment_df,
)
from app.utils.csv_utils import dataframe_to_csv_bytes, read_validated_csv

router = APIRouter(prefix="/api/predict", tags=["Predictions"])


@router.post("/churn", response_model=ChurnPredictionResponse)
def predict_churn(
    payload: ChurnInput,
    low_max: float | None = Query(default=None, gt=0.0, lt=1.0),
    medium_max: float | None = Query(default=None, gt=0.0, lt=1.0),
    db: Session = Depends(get_db),
):
    data = payload.model_dump()
    cid = data.pop("customer_id", None)
    df = pd.DataFrame([{col: data[col] for col in CHURN_FEATURE_COLUMNS}])
    if cid is not None:
        df["Customer ID"] = cid

    result = predict_churn_df(df, include_shap=True, low_max=low_max, medium_max=medium_max)[0]

    # Log real inference result
    db.add(
        ChurnPrediction(
            customer_id=cid,
            model_name=result["model_name"],
            input_json=json.dumps(data),
            churn_probability=result["churn_probability"],
            predicted_churn=result["predicted_churn"],
            risk_category=result["risk_category"],
            source="api_inference",
        )
    )
    db.commit()
    return result


@router.post("/churn/batch")
async def predict_churn_batch(
    file: UploadFile = File(...),
    low_max: float | None = Query(default=None, gt=0.0, lt=1.0),
    medium_max: float | None = Query(default=None, gt=0.0, lt=1.0),
    as_csv: bool = Query(default=False),
):
    df = await read_validated_csv(file, required_columns=CHURN_FEATURE_COLUMNS)
    results = predict_churn_df(df, include_shap=False, low_max=low_max, medium_max=medium_max)
    if as_csv:
        out_df = pd.DataFrame(
            [
                {
                    "Customer ID": r["customer_id"],
                    "Predicted_Churn_Probability": r["churn_probability"],
                    "Predicted_Churn": r["predicted_churn"],
                    "Risk_Category": r["risk_category"],
                }
                for r in results
            ]
        )
        return Response(
            content=dataframe_to_csv_bytes(out_df),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="vantara_churn_predictions.csv"'},
        )
    return {
        "count": len(results),
        "feature_order": CHURN_FEATURE_COLUMNS,
        "predictions": results,
    }


@router.post("/clv", response_model=ClvPredictionResponse)
def predict_clv(payload: ClvInput, db: Session = Depends(get_db)):
    data = payload.model_dump()
    cid = data.pop("customer_id", None)
    df = pd.DataFrame([{col: data[col] for col in CLV_FEATURE_COLUMNS}])
    if cid is not None:
        df["Customer ID"] = cid

    result = predict_clv_df(df)[0]

    db.add(
        RevenuePrediction(
            customer_id=cid,
            input_json=json.dumps(data),
            purchase_probability=result["purchase_probability"],
            expected_spending_conditional=result["expected_spending_conditional"],
            predicted_revenue_90d=result["predicted_revenue_90d"],
            source="api_inference",
        )
    )
    db.commit()
    return result


@router.post("/clv/batch")
async def predict_clv_batch(
    file: UploadFile = File(...),
    as_csv: bool = Query(default=False),
):
    df = await read_validated_csv(file, required_columns=CLV_FEATURE_COLUMNS)
    results = predict_clv_df(df)
    if as_csv:
        out_df = pd.DataFrame(
            [
                {
                    "Customer ID": r["customer_id"],
                    "Purchase_Probability": r["purchase_probability"],
                    "Expected_Spending_Conditional": r["expected_spending_conditional"],
                    "Predicted_90D_Revenue": r["predicted_revenue_90d"],
                }
                for r in results
            ]
        )
        return Response(
            content=dataframe_to_csv_bytes(out_df),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="vantara_90d_revenue_predictions.csv"'},
        )
    return {
        "count": len(results),
        "feature_order": CLV_FEATURE_COLUMNS,
        "terminology_notice": "Predicted 90-Day Revenue is a future revenue proxy, not true long-term CLV.",
        "predictions": results,
    }


@router.post("/segment", response_model=SegmentPredictionResponse)
def predict_segment(payload: SegmentInput):
    data = payload.model_dump()
    cid = data.pop("customer_id", None)
    df = pd.DataFrame([{col: data[col] for col in SEGMENTATION_FEATURE_COLUMNS}])
    if cid is not None:
        df["Customer ID"] = cid
    return predict_segment_df(df)[0]


@router.post("/anomaly", response_model=AnomalyPredictionResponse)
def predict_anomaly(payload: AnomalyInput):
    data = payload.model_dump()
    cid = data.pop("customer_id", None)
    df = pd.DataFrame([{col: data[col] for col in AUTOENCODER_FEATURE_COLUMNS}])
    if cid is not None:
        df["Customer ID"] = cid
    return predict_anomaly_df(df)[0]
