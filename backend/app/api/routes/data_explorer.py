from __future__ import annotations

from fastapi import APIRouter, File, UploadFile

from app.core.config import (
    AUTOENCODER_FEATURE_COLUMNS,
    CHURN_FEATURE_COLUMNS,
    CLV_FEATURE_COLUMNS,
    SEGMENTATION_FEATURE_COLUMNS,
)
from app.utils.csv_utils import read_validated_csv

router = APIRouter(prefix="/api/data", tags=["Data Explorer"])


@router.post("/profile")
async def profile_uploaded_csv(file: UploadFile = File(...)):
    df = await read_validated_csv(file)
    cols = list(df.columns)
    missing_values = {c: int(df[c].isna().sum()) for c in cols}
    dtypes = {c: str(df[c].dtype) for c in cols}

    numeric_cols = df.select_dtypes(include="number").columns.tolist()
    stats = {}
    for c in numeric_cols[:30]:
        s = df[c].dropna()
        if len(s) == 0:
            continue
        stats[c] = {
            "count": int(s.count()),
            "mean": round(float(s.mean()), 4),
            "std": round(float(s.std()), 4) if len(s) > 1 else 0.0,
            "min": round(float(s.min()), 4),
            "median": round(float(s.median()), 4),
            "max": round(float(s.max()), 4),
        }

    def _compat(req):
        missing = [c for c in req if c not in cols]
        return {"compatible": len(missing) == 0, "required": req, "missing": missing}

    return {
        "filename": file.filename,
        "rows": int(len(df)),
        "columns": cols,
        "dtypes": dtypes,
        "missing_values": missing_values,
        "numeric_summary": stats,
        "preview": df.head(50).fillna("").to_dict(orient="records"),
        "model_compatibility": {
            "churn_prediction": _compat(CHURN_FEATURE_COLUMNS),
            "revenue_90d_prediction": _compat(CLV_FEATURE_COLUMNS),
            "kmeans_segmentation": _compat(SEGMENTATION_FEATURE_COLUMNS),
            "autoencoder_anomaly": _compat(AUTOENCODER_FEATURE_COLUMNS),
        },
    }
