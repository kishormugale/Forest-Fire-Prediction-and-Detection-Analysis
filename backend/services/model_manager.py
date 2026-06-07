"""Centralised model loader and registry.

Key fix: `is_available()` and `get_model()` both call `_ensure_loaded()` so
models are lazily loaded on first use even when `load_all_models()` was never
called explicitly (e.g. in tests or direct service imports).
"""

import os
import logging
import pickle

logger = logging.getLogger(__name__)

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(_BACKEND_DIR, "models")

_PKL_MODELS = [
    "classifier_rf",
    "classifier_xgb",
    "classifier_svm",
    "classifier_lr",
    "kmeans_model",
    "dbscan_model",
    "mlp_scaler",
    "lstm_scaler",
    "ctgan_model",
]

_H5_MODELS = [
    "mlp_regressor",
    "lstm_forecaster",
    "cnn_fire_detector",
]

_HF_MODELS = {"summarizer", "ner"}


class ModelManager:
    def __init__(self):
        self.models: dict = {}
        self.unavailable: set = set()
        self._loaded: bool = False

    # ------------------------------------------------------------------
    def load_all_models(self):
        """Load .pkl and Keras models eagerly; HuggingFace models are lazy.
        Prefers .keras format (Keras 3 native) over legacy .h5.
        """
        if self._loaded:
            return  # already loaded, skip
        self._loaded = True

        # --- pickle models ---
        for name in _PKL_MODELS:
            path = os.path.join(MODELS_DIR, f"{name}.pkl")
            try:
                with open(path, "rb") as f:
                    self.models[name] = pickle.load(f)
                logger.info("Loaded pkl model: %s", name)
            except Exception as exc:
                logger.error("Failed to load pkl model %s: %s", name, exc)
                self.unavailable.add(name)

        # --- Keras models: prefer .keras, fall back to .h5 ---
        for name in _H5_MODELS:
            keras_path = os.path.join(MODELS_DIR, f"{name}.keras")
            h5_path = os.path.join(MODELS_DIR, f"{name}.h5")
            path = keras_path if os.path.isfile(keras_path) else h5_path
            try:
                import tensorflow as tf  # noqa: F401
                # safe_mode=False needed for models with Lambda layers (e.g. bidirectional LSTM)
                try:
                    model = tf.keras.models.load_model(path, safe_mode=False)
                except TypeError:
                    # Older Keras versions don't have safe_mode parameter
                    model = tf.keras.models.load_model(path)
                self.models[name] = model
                fmt = ".keras" if path == keras_path else ".h5"
                logger.info("Loaded Keras model: %s (%s)", name, fmt)
            except Exception as exc:
                logger.error("Failed to load Keras model %s: %s", name, exc)
                self.unavailable.add(name)

    # ------------------------------------------------------------------
    def _ensure_loaded(self):
        """Lazily load all models if not already loaded."""
        if not self._loaded:
            logger.info("Models not yet loaded — triggering lazy load.")
            self.load_all_models()

    # ------------------------------------------------------------------
    def get_model(self, name: str):
        """Return a loaded model by name, lazy-loading if necessary."""
        if name in _HF_MODELS:
            return self._load_hf_pipeline(name)

        all_known = set(_PKL_MODELS) | set(_H5_MODELS) | _HF_MODELS
        if name not in all_known:
            raise ValueError(f"Unknown model name: '{name}'")

        # Ensure models are loaded before trying to retrieve
        self._ensure_loaded()

        return self.models.get(name)

    # ------------------------------------------------------------------
    def is_available(self, name: str) -> bool:
        """Check if a model is available. Triggers lazy load if needed."""
        self._ensure_loaded()
        return name not in self.unavailable

    # ------------------------------------------------------------------
    def _load_hf_pipeline(self, name: str):
        """Lazy-load a HuggingFace pipeline and cache it."""
        if name in self.models:
            return self.models[name]

        try:
            from transformers import pipeline  # noqa: F401

            if name == "summarizer":
                pipe = pipeline(
                    "summarization",
                    model="facebook/bart-large-cnn",
                    device=-1,
                )
            elif name == "ner":
                pipe = pipeline(
                    "ner",
                    model="dslim/bert-base-NER",
                    aggregation_strategy="simple",
                    device=-1,
                )
            else:
                raise ValueError(f"Unknown HuggingFace model: {name}")

            self.models[name] = pipe
            logger.info("Lazy-loaded HuggingFace pipeline: %s", name)
            return pipe
        except Exception as exc:
            logger.error("Failed to load HuggingFace pipeline %s: %s", name, exc)
            self.unavailable.add(name)
            return None


model_manager = ModelManager()
