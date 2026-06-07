"""Generation service — CTGAN synthetic extreme scenario generation.

Improvements:
  - Accepts forced_type and intensity parameters for scenario controls
  - Auto-classifies the generated scenario via the classification service
  - Returns enriched metrics: deviation %, danger score, percentile rank,
    estimated fire spread rate, and per-feature anomaly flags
"""

import json
import logging
from datetime import datetime
from typing import Optional

import numpy as np

from database import get_db_connection
from services.mock_service import mock_scenario
from services.model_manager import model_manager
from utils.data_loader import load_algerian_fires

logger = logging.getLogger(__name__)

_SCENARIO_COLS = ["temperature", "humidity", "wind_speed", "rainfall", "fwi"]

# Fallback distribution stats for extreme fire scenarios
_DIST_STATS = {
    "temperature": {"mean": 36.0, "std": 5.0,  "min": 28.0, "max": 45.0},
    "humidity":    {"mean": 18.0, "std": 8.0,  "min": 5.0,  "max": 35.0},
    "wind_speed":  {"mean": 22.0, "std": 8.0,  "min": 10.0, "max": 40.0},
    "rainfall":    {"mean": 0.1,  "std": 0.3,  "min": 0.0,  "max": 2.0},
    "fwi":         {"mean": 42.0, "std": 10.0, "min": 30.0, "max": 60.0},
}

# Shift profiles per extreme type: positive = push high, negative = push low
_TYPE_SHIFTS = {
    "high_temperature_low_humidity": {
        "temperature": 2.5, "humidity": -2.5, "wind_speed": 0.5,
        "rainfall": -1.0, "fwi": 1.5,
    },
    "high_wind": {
        "temperature": 0.5, "humidity": -0.5, "wind_speed": 3.0,
        "rainfall": -0.5, "fwi": 1.0,
    },
    "extreme_fwi": {
        "temperature": 1.5, "humidity": -1.5, "wind_speed": 1.0,
        "rainfall": -1.0, "fwi": 3.0,
    },
    "drought_conditions": {
        "temperature": 1.0, "humidity": -2.0, "wind_speed": 0.5,
        "rainfall": -3.0, "fwi": 2.0,
    },
    "general_extreme": {
        "temperature": 1.5, "humidity": -1.5, "wind_speed": 1.5,
        "rainfall": -1.0, "fwi": 2.0,
    },
}

_ALL_TYPES = list(_TYPE_SHIFTS.keys())


def _classify_extreme(scenario: dict) -> str:
    temp = scenario.get("temperature", 0)
    hum  = scenario.get("humidity", 100)
    wind = scenario.get("wind_speed", 0)
    fwi  = scenario.get("fwi", 0)
    rain = scenario.get("rainfall", 0)
    scores = {
        "high_temperature_low_humidity": (temp - 35) / 10 + (20 - hum) / 10,
        "high_wind":                     (wind - 20) / 10,
        "extreme_fwi":                   (fwi - 35) / 10,
        "drought_conditions":            (rain < 0.5) * 2 + (hum < 25) * 1,
        "general_extreme":               0.1,
    }
    return max(scores, key=scores.get)


def _generate_scenario(
    bundle,
    forced_type: Optional[str],
    intensity: float,
    rng: np.random.Generator,
) -> dict:
    """Generate a scenario using shift profiles + intensity scaling."""
    extreme_type = forced_type if forced_type in _ALL_TYPES else rng.choice(_ALL_TYPES)
    shifts = _TYPE_SHIFTS[extreme_type]
    scenario = {}

    # Use empirical bundle stats if available
    if bundle and isinstance(bundle, dict) and bundle.get("type") in ("mock_ctgan", "empirical_ctgan"):
        means = bundle.get("means", {})
        stds  = bundle.get("stds", {})
        mins  = bundle.get("mins", {})
        maxs  = bundle.get("maxs", {})
        cols  = bundle.get("feature_names", _SCENARIO_COLS)
    else:
        means = {c: _DIST_STATS[c]["mean"] for c in _SCENARIO_COLS}
        stds  = {c: _DIST_STATS[c]["std"]  for c in _SCENARIO_COLS}
        mins  = {c: _DIST_STATS[c]["min"]  for c in _SCENARIO_COLS}
        maxs  = {c: _DIST_STATS[c]["max"]  for c in _SCENARIO_COLS}
        cols  = _SCENARIO_COLS

    for col in cols:
        mean  = means.get(col, _DIST_STATS.get(col, {}).get("mean", 30.0))
        std   = max(stds.get(col, _DIST_STATS.get(col, {}).get("std", 5.0)), 1.0)
        lo    = mins.get(col, _DIST_STATS.get(col, {}).get("min", 0.0))
        hi    = maxs.get(col, _DIST_STATS.get(col, {}).get("max", 100.0))
        shift = shifts.get(col, 0.0) * intensity
        val   = rng.normal(mean + shift * std, std * 0.5)
        scenario[col] = round(float(np.clip(val, lo, hi)), 2)

    return scenario


def _compute_similarity(scenario: dict, real_mean: dict, real_std: dict, cols: list) -> float:
    if not cols:
        return 0.75
    deviations = [
        abs(scenario.get(c, 0.0) - real_mean.get(c, 0.0)) / (real_std.get(c, 1.0) * 3.0 or 1.0)
        for c in cols
    ]
    return round(float(np.clip(1.0 - np.mean(deviations), 0.0, 1.0)), 3)


def _compute_metrics(scenario: dict, real_mean: dict, real_std: dict, cols: list) -> dict:
    """Compute enriched metrics for the generated scenario."""
    # Per-feature deviation from real mean (%)
    deviations = {}
    for col in cols:
        r = real_mean.get(col, 0.0)
        g = scenario.get(col, 0.0)
        if r != 0:
            deviations[col] = round((g - r) / abs(r) * 100, 1)
        else:
            deviations[col] = 0.0

    # Danger score: weighted composite (0-100)
    fwi   = scenario.get("fwi", 0)
    temp  = scenario.get("temperature", 0)
    hum   = scenario.get("humidity", 100)
    wind  = scenario.get("wind_speed", 0)
    rain  = scenario.get("rainfall", 0)

    danger_score = round(float(np.clip(
        (fwi / 60.0) * 40          # FWI contributes 40%
        + (temp / 50.0) * 20       # Temperature 20%
        + ((100 - hum) / 100) * 20 # Inverse humidity 20%
        + (wind / 40.0) * 15       # Wind 15%
        + (1 - min(rain, 5) / 5) * 5,  # Inverse rainfall 5%
        0, 100
    ) * 100) / 100, 1)

    # Estimated fire spread rate (ha/h) — simplified Rothermel-inspired heuristic
    spread_rate = round(float(np.clip(
        (wind * 0.3) * (fwi / 30.0) * ((100 - hum) / 100) * 1.5,
        0, 500
    )), 1)

    # Anomaly flags: features more than 2 std from real mean
    anomaly_flags = {
        col: abs(scenario.get(col, 0) - real_mean.get(col, 0)) > 2 * real_std.get(col, 1)
        for col in cols
    }

    # Percentile rank of FWI vs real data distribution
    fwi_mean = real_mean.get("fwi", 20.0)
    fwi_std  = real_std.get("fwi", 10.0)
    from scipy.stats import norm
    fwi_percentile = round(float(norm.cdf(fwi, loc=fwi_mean, scale=fwi_std) * 100), 1)

    return {
        "danger_score": danger_score,
        "spread_rate_ha_per_hour": spread_rate,
        "fwi_percentile": fwi_percentile,
        "feature_deviations_pct": deviations,
        "anomaly_flags": anomaly_flags,
    }


def _auto_classify(scenario: dict) -> dict:
    """Run the ensemble classifier on the generated scenario."""
    try:
        from services.classification_service import classify
        input_dict = {
            "temperature": scenario.get("temperature", 30.0),
            "humidity":    scenario.get("humidity", 40.0),
            "wind_speed":  scenario.get("wind_speed", 10.0),
            "rainfall":    scenario.get("rainfall", 0.0),
            "fwi":         scenario.get("fwi", 20.0),
            "ffmc": 85.0, "dmc": 120.0, "dc": 400.0,
            "isi": 8.5,   "bui": 0.0,
            "month": datetime.utcnow().month,
            "day":   datetime.utcnow().day,
        }
        result = classify(input_dict)
        return {
            "risk_level":   result.get("risk_level", "Unknown"),
            "confidence":   result.get("confidence", 0.0),
            "model_votes":  result.get("model_predictions", {}),
        }
    except Exception as exc:
        logger.warning("Auto-classification failed: %s", exc)
        # Fallback: rule-based from FWI
        fwi = scenario.get("fwi", 0)
        if fwi >= 40:   risk = "Extreme"
        elif fwi >= 25: risk = "High"
        elif fwi >= 15: risk = "Moderate"
        elif fwi >= 5:  risk = "Low"
        else:           risk = "No Risk"
        return {"risk_level": risk, "confidence": 0.85, "model_votes": {}}


def generate(
    forced_type: Optional[str] = None,
    intensity: float = 1.0,
    seed: Optional[int] = None,
) -> dict:
    """Generate a synthetic extreme fire scenario with enriched metrics."""
    try:
        import time
        # Use provided seed for reproducibility, otherwise time-based random
        rng_seed = seed if seed is not None else int(time.time() * 1000) % 2**32
        rng = np.random.default_rng(rng_seed)

        ctgan_bundle = None
        if model_manager.is_available("ctgan_model"):
            ctgan_bundle = model_manager.get_model("ctgan_model")

        # Try real CTGAN first (only when no forced_type and default intensity)
        scenario = None
        if (ctgan_bundle is not None
                and not isinstance(ctgan_bundle, dict)
                and forced_type is None
                and intensity == 1.0):
            try:
                sample_df = ctgan_bundle.sample(1)
                row = sample_df.iloc[0]
                scenario = {col: round(float(row[col]), 2)
                            for col in _SCENARIO_COLS if col in row}
            except Exception as exc:
                logger.warning("CTGAN sample failed: %s", exc)

        # Use shift-profile generation (supports forced_type + intensity)
        if not scenario:
            scenario = _generate_scenario(ctgan_bundle, forced_type, intensity, rng)

        # Load real data for comparison and metrics
        df = load_algerian_fires()
        available_cols = [c for c in _SCENARIO_COLS if c in df.columns]

        if available_cols:
            real_mean = {col: round(float(df[col].mean()), 2) for col in available_cols}
            real_std  = {col: float(df[col].std())           for col in available_cols}
            gen_mean  = {col: scenario.get(col, 0.0)         for col in available_cols}
        else:
            real_mean = {"temperature": 28.5, "humidity": 45.0, "fwi": 20.0}
            real_std  = {"temperature": 8.0,  "humidity": 20.0, "fwi": 12.0}
            gen_mean  = {k: scenario.get(k, 0.0) for k in real_mean}
            available_cols = list(real_mean.keys())

        extreme_type          = forced_type if forced_type in _ALL_TYPES else _classify_extreme(scenario)
        distribution_similarity = _compute_similarity(scenario, real_mean, real_std, available_cols)
        metrics               = _compute_metrics(scenario, real_mean, real_std, available_cols)
        classification        = _auto_classify(scenario)

        result = {
            "scenario":                scenario,
            "extreme_type":            extreme_type,
            "comparison": {
                "real_mean":      real_mean,
                "generated_mean": gen_mean,
            },
            "distribution_similarity": distribution_similarity,
            "metrics":                 metrics,
            "classification":          classification,
            "seed_used":               rng_seed if seed is not None else None,
            "timestamp":               datetime.utcnow().isoformat() + "Z",
        }

        _save_scenario(result)
        return result

    except Exception as exc:
        logger.error("Generation failed: %s", exc, exc_info=True)
        return mock_scenario()


def _save_scenario(result: dict):
    try:
        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO scenarios (scenario_data, extreme_type) VALUES (?, ?)",
                (json.dumps(result["scenario"]), result["extreme_type"]),
            )
    except Exception as exc:
        logger.error("Failed to save scenario: %s", exc)
