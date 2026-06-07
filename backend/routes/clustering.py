"""Clustering route — POST /api/cluster."""

import logging
from datetime import datetime
from typing import List

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from services.clustering_service import cluster

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["clustering"])


class CoordinatePoint(BaseModel):
    lat: float
    lon: float
    brightness: float = 300.0


class ClusteringRequest(BaseModel):
    coordinates: List[CoordinatePoint]
    algorithm: str = "kmeans"
    n_clusters: int = 5


@router.post("/cluster")
async def cluster_hotspots(request: ClusteringRequest):
    try:
        coords = [c.model_dump() for c in request.coordinates]
        result = cluster(coords, request.algorithm, request.n_clusters)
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
        logger.error("Clustering endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
