"""Prediction route — POST /api/predict-area."""

import logging
from datetime import datetime

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from services.prediction_service import predict

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["prediction"])


class PredictionRequest(BaseModel):
    temperature: float
    humidity: float
    wind_speed: float
    rainfall: float
    ffmc: float
    dmc: float
    dc: float
    isi: float


@router.post("/predict-area")
async def predict_burn_area(request: PredictionRequest):
    try:
        result = predict(request.model_dump())
        return result
    except ValueError as exc:
        return JSONResponse(
            status_code=400,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
    except Exception as exc:
        logger.error("Prediction endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
