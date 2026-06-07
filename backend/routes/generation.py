"""Generation route — POST /api/generate-scenario."""

import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from services.generation_service import generate

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["generation"])


class GenerateRequest(BaseModel):
    extreme_type: Optional[str] = None   # force a specific extreme type
    intensity: Optional[float] = 1.0    # 0.5 = mild, 1.0 = normal, 2.0 = extreme
    seed: Optional[int] = None          # None = random each time, int = reproducible


@router.post("/generate-scenario")
async def generate_extreme_scenario(request: GenerateRequest = GenerateRequest()):
    try:
        result = generate(
            forced_type=request.extreme_type,
            intensity=request.intensity,
            seed=request.seed,
        )
        return result
    except Exception as exc:
        logger.error("Generation endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
