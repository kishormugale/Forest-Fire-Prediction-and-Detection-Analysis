"""Analysis route — POST /api/analyze-policy."""

import logging
from datetime import datetime

from fastapi import APIRouter, UploadFile, File
from fastapi.responses import JSONResponse

from services.analysis_service import analyze
from utils.validators import validate_document_file

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/analyze-policy")
async def analyze_policy_document(file: UploadFile = File(...)):
    try:
        file_bytes = await file.read()
        content_type = file.content_type or "text/plain"
        validate_document_file(content_type, len(file_bytes))
        result = analyze(file_bytes, file.filename or "document.txt")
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
        logger.error("Analysis endpoint error: %s", exc, exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": True,
                "message": str(exc),
                "timestamp": datetime.utcnow().isoformat() + "Z",
            },
        )
