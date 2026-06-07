"""Forecasting route — GET /api/forecast."""

import logging
from datetime import datetime

from fastapi import APIRouter, Query, BackgroundTasks
from fastapi.responses import JSONResponse

from services.forecasting_service import forecast, _save_forecasts

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["forecasting"])


@router.get("/forecast")
async def forecast_fire_risk(
    days: int = Query(default=7, ge=1, le=30, description="Number of days to forecast (1-30)"),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    """Generate multi-day fire risk forecast.
    
    The forecast is returned immediately in the response. Database storage
    happens asynchronously in the background to minimize latency.
    
    Args:
        days: Forecast horizon in days (1-30)
        
    Returns:
        JSON with forecasts array, trends, and metadata
    """
    try:
        result = forecast(days)
        
        # Save forecasts in background to avoid blocking response
        if "forecasts" in result and not result.get("is_mock_forecast", False):
            background_tasks.add_task(_save_forecasts, result["forecasts"])
        
        return result
    except Exception as exc:
        logger.error("Forecasting endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
