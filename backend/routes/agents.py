"""Agent routes — /api/agents/*."""

import logging
from datetime import datetime

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from services.agent_service import AlertAgent, DroneAgent, StrategyAgent

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["agents"])


@router.get("/agents/alert/status")
async def get_alert_agent_status():
    try:
        return AlertAgent().get_status()
    except Exception as exc:
        logger.error("AlertAgent error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )


@router.get("/agents/drone/detections")
async def get_drone_detections():
    try:
        return DroneAgent().get_detections()
    except Exception as exc:
        logger.error("DroneAgent error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )


@router.get("/agents/strategy/recommendations")
async def get_strategy_recommendations():
    try:
        return StrategyAgent().get_recommendations()
    except Exception as exc:
        logger.error("StrategyAgent error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
