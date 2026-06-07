"""Detection routes — POST /api/detect-fire, GET /api/images/{filename}."""

import logging
import os
from datetime import datetime

from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, JSONResponse

from services.detection_service import detect, _PROCESSED_DIR
from utils.validators import validate_image_file

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["detection"])

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_SAMPLE_IMAGES_DIR = os.path.join(_BACKEND_DIR, "data", "sample_images")


@router.post("/detect-fire")
async def detect_fire_in_image(file: UploadFile = File(...)):
    try:
        image_bytes = await file.read()
        content_type = file.content_type or "application/octet-stream"
        validate_image_file(content_type, len(image_bytes))
        result = detect(image_bytes)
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
        logger.error("Detection endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )


@router.get("/images/{filename}")
async def serve_image(filename: str):
    # Prevent path traversal
    safe_name = os.path.basename(filename)

    # Check processed dir first, then sample images
    for directory in [_PROCESSED_DIR, _SAMPLE_IMAGES_DIR]:
        path = os.path.join(directory, safe_name)
        if os.path.isfile(path):
            return FileResponse(path)

    raise HTTPException(status_code=404, detail=f"Image '{safe_name}' not found.")
