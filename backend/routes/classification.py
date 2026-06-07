"""Classification route — POST /api/classify."""

import logging
from datetime import datetime

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from services.classification_service import classify

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["classification"])


class ClassificationRequest(BaseModel):
    temperature: float
    humidity: float
    wind_speed: float
    rainfall: float
    fwi: float
    month: int = Field(default=1)
    day: int = Field(default=1)
    ffmc: float = Field(default=0.0)
    dmc: float = Field(default=0.0)
    dc: float = Field(default=0.0)
    isi: float = Field(default=0.0)
    bui: float = Field(default=0.0)


@router.post("/classify")
async def classify_fire_risk(request: ClassificationRequest):
    try:
        result = classify(request.model_dump())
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
        logger.error("Classification endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
