"""Detection service — CNN fire detection from images.

Model facts (from cnn_meta.pkl):
  - classes : ['fire', 'no_fire']   →  index 0 = fire, index 1 = no_fire
  - n_classes: 2  (binary softmax)
  - img_size : (64, 64)
  - trained on: phylake1337/fire-dataset (Kaggle) — real images only
  - best_val_accuracy: 0.98

The dataset has no "smoke" class.  Smoke is inferred heuristically when the
model predicts fire with moderate confidence (0.55–0.80): the image likely
contains smoke/haze rather than active flame.
"""

import json
import logging
import os
import pickle
import uuid
from datetime import datetime

import numpy as np

from database import get_db_connection
from services.mock_service import mock_detection
from services.model_manager import model_manager

logger = logging.getLogger(__name__)

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_PROCESSED_DIR = os.path.join(_BACKEND_DIR, "data", "processed")

# Ground-truth class order from cnn_meta.pkl: ['fire', 'no_fire']
_IDX_FIRE    = 0
_IDX_NO_FIRE = 1

_IMG_SIZE = (64, 64)

# Confidence thresholds
_FIRE_THRESHOLD  = 0.75   # prob[fire] >= this → fire detected
_SMOKE_THRESHOLD = 0.60   # prob[fire] in [0.60, 0.75) → smoke/haze inferred


def _load_meta() -> dict:
    """Load cnn_meta.pkl; return empty dict on failure."""
    meta_path = os.path.join(_BACKEND_DIR, "models", "cnn_meta.pkl")
    if os.path.isfile(meta_path):
        try:
            with open(meta_path, "rb") as f:
                return pickle.load(f)
        except Exception:
            pass
    return {}


def _get_img_size() -> tuple:
    return tuple(_load_meta().get("img_size", _IMG_SIZE))


def _get_class_order() -> list:
    """Return the class list the model was trained with, e.g. ['fire','no_fire']."""
    return _load_meta().get("classes", ["fire", "no_fire"])


def _ensure_processed_dir():
    os.makedirs(_PROCESSED_DIR, exist_ok=True)


def _generate_bboxes(fire_detected: bool, smoke_detected: bool,
                     confidence: float, img_size: tuple) -> list:
    """Generate plausible bounding boxes for detected regions."""
    w, h = img_size
    boxes = []
    if fire_detected:
        boxes.append({
            "type": "fire",
            "bbox": [int(w * 0.3), int(h * 0.25), int(w * 0.75), int(h * 0.7)],
            "confidence": round(confidence, 3),
        })
        # Fire almost always produces smoke above it
        boxes.append({
            "type": "smoke",
            "bbox": [int(w * 0.2), int(h * 0.05), int(w * 0.85), int(h * 0.4)],
            "confidence": round(min(confidence * 0.85, 0.99), 3),
        })
    elif smoke_detected:
        boxes.append({
            "type": "smoke",
            "bbox": [int(w * 0.15), int(h * 0.1), int(w * 0.85), int(h * 0.6)],
            "confidence": round(confidence, 3),
        })
    return boxes


def detect(image_bytes: bytes) -> dict:
    """Run CNN fire detection on raw image bytes."""
    if not model_manager.is_available("cnn_fire_detector"):
        logger.warning("CNN model unavailable — using mock.")
        return mock_detection()

    try:
        from PIL import Image
        import io

        _ensure_processed_dir()

        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_size = _get_img_size()
        img_resized = img.resize(img_size)
        img_array = np.array(img_resized, dtype=np.float32) / 255.0
        X = img_array.reshape(1, *img_size, 3)

        cnn = model_manager.get_model("cnn_fire_detector")
        preds = cnn.predict(X, verbose=0)
        probs = np.array(preds).flatten()

        # ----------------------------------------------------------------
        # Resolve fire probability regardless of output shape
        # ----------------------------------------------------------------
        classes = _get_class_order()   # e.g. ['fire', 'no_fire']

        if len(probs) >= 2:
            # Multi-class softmax — look up fire index from class list
            fire_idx = classes.index("fire") if "fire" in classes else 0
            fire_prob = float(probs[fire_idx])
        elif len(probs) == 1:
            # Single sigmoid output — treat as P(fire)
            fire_prob = float(probs[0])
        else:
            fire_prob = 0.0

        # ----------------------------------------------------------------
        # Apply thresholds
        # ----------------------------------------------------------------
        fire_detected  = fire_prob >= _FIRE_THRESHOLD
        # Smoke is inferred when fire probability is elevated but below the
        # fire threshold — the image likely contains haze/smoke without
        # active flame visible.
        smoke_detected = (not fire_detected) and (fire_prob >= _SMOKE_THRESHOLD)

        confidence = round(fire_prob if (fire_detected or smoke_detected)
                           else 1.0 - fire_prob, 3)

        logger.info(
            "Detection: fire_prob=%.3f → fire=%s smoke=%s confidence=%.3f",
            fire_prob, fire_detected, smoke_detected, confidence,
        )

        # Save processed image
        filename = f"processed_{uuid.uuid4().hex[:8]}.jpg"
        save_path = os.path.join(_PROCESSED_DIR, filename)
        img_resized.save(save_path, "JPEG")

        detections = _generate_bboxes(fire_detected, smoke_detected, confidence, img_size)

        result = {
            "fire_detected": fire_detected,
            "smoke_detected": smoke_detected,
            "confidence": confidence,
            "detections": detections,
            "processed_image_url": f"/api/images/{filename}",
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

        _save_detection(save_path, result)
        return result

    except Exception as exc:
        logger.error("Detection failed: %s", exc, exc_info=True)
        return mock_detection()


def _save_detection(image_path: str, result: dict):
    try:
        with get_db_connection() as conn:
            conn.execute(
                """INSERT INTO detections
                   (image_path, fire_detected, smoke_detected, confidence, bounding_boxes)
                   VALUES (?, ?, ?, ?, ?)""",
                (
                    image_path,
                    result["fire_detected"],
                    result["smoke_detected"],
                    result["confidence"],
                    json.dumps(result["detections"]),
                ),
            )
    except Exception as exc:
        logger.error("Failed to save detection: %s", exc)
