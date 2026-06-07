"""FastAPI application entry point."""

import logging
import logging.handlers
import os
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from database import init_database
from services.model_manager import model_manager

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
os.makedirs(settings.logs_dir, exist_ok=True)

_log_formatter = logging.Formatter(
    "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
# Use delay=True so the file is only opened when the first log record is
# emitted, avoiding the WinError 32 file-lock conflict on Windows when
# multiple processes start simultaneously.
_file_handler = logging.handlers.TimedRotatingFileHandler(
    settings.log_file, when="midnight", backupCount=7, encoding="utf-8", delay=True
)
_file_handler.setFormatter(_log_formatter)

logging.basicConfig(
    level=getattr(logging, settings.log_level, logging.INFO),
    handlers=[logging.StreamHandler(), _file_handler],
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Lifespan (replaces deprecated @app.on_event)
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Forest Fire Analytics Dashboard backend…")
    init_database()
    model_manager.load_all_models()
    logger.info("Startup complete.")
    yield
    logger.info("Shutting down Forest Fire Analytics Dashboard backend.")

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(title="Forest Fire Analytics Dashboard", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
from routes.classification import router as classification_router
from routes.clustering import router as clustering_router
from routes.prediction import router as prediction_router
from routes.forecasting import router as forecasting_router
from routes.detection import router as detection_router
from routes.generation import router as generation_router
from routes.analysis import router as analysis_router
from routes.agents import router as agents_router
from routes.chat import router as chat_router

app.include_router(classification_router)
app.include_router(clustering_router)
app.include_router(prediction_router)
app.include_router(forecasting_router)
app.include_router(detection_router)
app.include_router(generation_router)
app.include_router(analysis_router)
app.include_router(agents_router)
app.include_router(chat_router)


# ---------------------------------------------------------------------------
# Global exception handler
# ---------------------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception: %s", exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "error": True,
            "message": str(exc),
            "timestamp": datetime.utcnow().isoformat() + "Z",
        },
    )


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app:app",
        host=settings.host,
        port=settings.port,
        reload=False,
    )
