from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("vantara.exceptions")


class ArtifactMissingError(Exception):
    """Raised when an inference endpoint is called without required trained artifacts."""

    def __init__(
        self,
        message: str,
        missing_files: List[str],
        required_features: Optional[List[str]] = None,
        hint: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.missing_files = missing_files
        self.required_features = required_features or []
        self.hint = (
            hint
            or "Export the missing artifact(s) from Vantara_Final.ipynb in Colab "
            "and place them in the project's models/, data/, or results/ directory, "
            "then restart the backend."
        )

    def to_payload(self) -> Dict[str, Any]:
        return {
            "error": self.message,
            "code": "ARTIFACT_MISSING",
            "missing_files": self.missing_files,
            "required_features": self.required_features,
            "hint": self.hint,
        }


class InvalidInputDataError(Exception):
    """Raised when uploaded CSV or input data violates validation constraints."""

    def __init__(self, message: str, details: Optional[Dict[str, Any]] = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or {}


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ArtifactMissingError)
    async def handle_artifact_missing(
        _request: Request, exc: ArtifactMissingError
    ) -> JSONResponse:
        logger.warning("ArtifactMissingError: %s | missing=%s", exc.message, exc.missing_files)
        return JSONResponse(status_code=503, content=exc.to_payload())

    @app.exception_handler(InvalidInputDataError)
    async def handle_invalid_data(
        _request: Request, exc: InvalidInputDataError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=400,
            content={
                "error": exc.message,
                "code": "INVALID_INPUT_DATA",
                "details": exc.details,
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": "Request validation failed.",
                "code": "VALIDATION_ERROR",
                "details": exc.errors(),
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled exception: %s", exc)
        return JSONResponse(
            status_code=500,
            content={
                "error": "An internal server error occurred.",
                "code": "INTERNAL_ERROR",
            },
        )
