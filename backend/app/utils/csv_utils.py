from __future__ import annotations

import io
from typing import List

import pandas as pd
from fastapi import UploadFile

from app.core.config import get_settings
from app.core.exceptions import InvalidInputDataError


async def read_validated_csv(upload: UploadFile, required_columns: List[str] | None = None) -> pd.DataFrame:
    settings = get_settings()
    filename = (upload.filename or "").lower()
    if not filename.endswith(".csv"):
        raise InvalidInputDataError(
            "Only CSV (.csv) files are accepted.",
            details={"filename": upload.filename},
        )

    raw = await upload.read()
    if len(raw) == 0:
        raise InvalidInputDataError("Uploaded CSV file is empty.")
    if len(raw) > settings.max_upload_bytes:
        raise InvalidInputDataError(
            f"Uploaded file exceeds maximum allowed size ({settings.max_upload_size_mb} MB).",
            details={"size_bytes": len(raw), "max_bytes": settings.max_upload_bytes},
        )

    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception as exc:
        raise InvalidInputDataError(f"Unable to parse CSV file: {exc}") from exc

    if len(df) == 0:
        raise InvalidInputDataError("Uploaded CSV contains headers but zero data rows.")
    if len(df) > settings.max_batch_rows:
        raise InvalidInputDataError(
            f"Uploaded CSV exceeds maximum batch rows ({settings.max_batch_rows}).",
            details={"rows": len(df)},
        )

    if required_columns:
        missing = [c for c in required_columns if c not in df.columns]
        if missing:
            raise InvalidInputDataError(
                "Uploaded CSV is missing required model feature columns.",
                details={
                    "missing_columns": missing,
                    "required_columns": required_columns,
                    "found_columns": list(df.columns),
                },
            )
    return df


def dataframe_to_csv_bytes(df: pd.DataFrame) -> bytes:
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue().encode("utf-8")
