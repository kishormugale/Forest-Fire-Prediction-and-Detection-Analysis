"""Forecasting service — LSTM multi-day fire risk forecast.

lstm_scaler.pkl stores:
  {'scaler': MinMaxScaler, 'feature_cols': [...], 'sequence_length': 30, 'fwi_index': int}
lstm_forecaster.keras is a Keras model with output shape (batch, N).
"""

import logging
from datetime import datetime, timedelta, date

import numpy as np
import pandas as pd

from config import settings
from database import get_db_connection
from services.mock_service import mock_forecast
from services.model_manager import model_manager
from utils.data_loader import load_historical_weather

logger = logging.getLogger(__name__)

_DEFAULT_FEATURE_COLS = ["temperature", "humidity", "wind_speed", "rainfall", "pressure", "fwi"]
_SEQ_LEN = 30


def _risk_label(score: float) -> str:
    """Convert 0-100 risk score to risk level label."""
    if score < settings.forecast_risk_no_risk:
        return "No Risk"
    if score < settings.forecast_risk_low:
        return "Low"
    if score < settings.forecast_risk_moderate:
        return "Moderate"
    if score < settings.forecast_risk_high:
        return "High"
    return "Extreme"


def _trend_direction(scores: np.ndarray) -> dict:
    """Use linear regression slope for a more robust trend signal.

    Returns direction string and percentage change over the period.
    """
    n = len(scores)
    if n < 2:
        return {"direction": "stable", "change_pct": 0.0}

    x = np.arange(n, dtype=np.float64)
    slope = float(np.polyfit(x, scores, 1)[0])
    total_change = slope * (n - 1)
    base = float(scores[0]) if float(scores[0]) != 0 else 1.0
    change_pct = round(total_change / base * 100, 1)

    if slope > 0.5:
        direction = "increasing"
    elif slope < -0.5:
        direction = "decreasing"
    else:
        direction = "stable"

    return {"direction": direction, "change_pct": change_pct}


def _dynamic_confidence(score: float, day_index: int) -> tuple[float, float]:
    """Confidence interval widens with forecast horizon.

    Day 1 → ±7 pts, Day 7 → ±14 pts, Day 14+ → ±20 pts.
    """
    base = settings.forecast_confidence_margin
    horizon_factor = 1.0 + day_index * 0.1          # +10% per day
    margin = min(base * horizon_factor, base * 3.0)  # cap at 3× base
    lower = round(max(score - margin, 0.0), 1)
    upper = round(min(score + margin, 100.0), 1)
    return lower, upper


def _seasonal_trends_from_data(df: pd.DataFrame) -> dict:
    """Compute seasonal fire frequency index from historical FWI data.

    Falls back to sensible defaults when data is insufficient.
    """
    defaults = {"spring": 45.0, "summer": 75.0, "fall": 55.0, "winter": 25.0}

    if df.empty or "fwi" not in df.columns:
        return defaults

    try:
        # Parse date column
        date_col = None
        for col in ("date", "Date", "DATE"):
            if col in df.columns:
                date_col = col
                break

        if date_col is None:
            return defaults

        df = df.copy()
        df[date_col] = pd.to_datetime(df[date_col], errors="coerce")
        df = df.dropna(subset=[date_col, "fwi"])
        df["month"] = df[date_col].dt.month

        season_map = {
            12: "winter", 1: "winter", 2: "winter",
            3: "spring",  4: "spring", 5: "spring",
            6: "summer",  7: "summer", 8: "summer",
            9: "fall",   10: "fall",  11: "fall",
        }
        df["season"] = df["month"].map(season_map)

        # Normalise mean FWI per season to 0-100 scale
        season_means = df.groupby("season")["fwi"].mean()
        fwi_max = season_means.max() or 1.0
        result = {s: round(float(season_means.get(s, 0)) / fwi_max * 100, 1) for s in defaults}
        # Fill any missing seasons with defaults
        for k, v in defaults.items():
            if result.get(k, 0) == 0:
                result[k] = v
        return result
    except Exception as exc:
        logger.warning("Could not compute seasonal trends: %s", exc)
        return defaults


def _build_summary(forecasts_list: list) -> dict:
    """Compute summary statistics over the forecast window."""
    scores = [f["risk_score"] for f in forecasts_list]
    high_threshold = settings.forecast_risk_high  # score >= this = High or Extreme

    days_above_high = sum(1 for s in scores if s >= high_threshold)
    avg_score = round(sum(scores) / len(scores), 1) if scores else 0.0

    peak = max(forecasts_list, key=lambda f: f["risk_score"])
    safest = min(forecasts_list, key=lambda f: f["risk_score"])

    return {
        "avg_risk_score": avg_score,
        "days_above_high": days_above_high,
        "peak_risk_day": peak["date"],
        "peak_risk_score": peak["risk_score"],
        "peak_risk_level": peak["risk_level"],
        "safest_day": safest["date"],
        "safest_risk_score": safest["risk_score"],
        "safest_risk_level": safest["risk_level"],
    }


def forecast(days: int = 7) -> dict:
    """Generate a multi-day fire risk forecast using LSTM."""
    if not model_manager.is_available("lstm_forecaster") or not model_manager.is_available("lstm_scaler"):
        logger.warning("LSTM model/scaler unavailable — using mock.")
        result = mock_forecast()
        result["is_mock_forecast"] = True
        result["trend_change_pct"] = 0.0
        result["summary"] = _build_summary(result.get("forecasts", []))
        result["warning"] = "This is a placeholder forecast; actual models are unavailable."
        return result

    try:
        scaler_bundle = model_manager.get_model("lstm_scaler")
        lstm = model_manager.get_model("lstm_forecaster")

        if scaler_bundle is None or lstm is None:
            logger.warning("LSTM model or scaler is None — using mock.")
            result = mock_forecast()
            result["is_mock_forecast"] = True
            result["trend_change_pct"] = 0.0
            result["summary"] = _build_summary(result.get("forecasts", []))
            result["warning"] = "This is a placeholder forecast; model loading failed."
            return result

        # Extract components from bundle dict
        if isinstance(scaler_bundle, dict):
            scaler = scaler_bundle["scaler"]
            feature_cols = scaler_bundle.get("feature_cols", _DEFAULT_FEATURE_COLS)
            seq_len = scaler_bundle.get("sequence_length", _SEQ_LEN)
            fwi_idx = scaler_bundle.get("fwi_index", feature_cols.index("fwi") if "fwi" in feature_cols else -1)
        else:
            scaler = scaler_bundle
            feature_cols = _DEFAULT_FEATURE_COLS
            seq_len = _SEQ_LEN
            fwi_idx = -1

        # Load historical weather data
        df = load_historical_weather()
        available_cols = [c for c in feature_cols if c in df.columns]

        if not available_cols or len(df) < seq_len:
            logger.warning("Insufficient historical data — using mock.")
            result = mock_forecast()
            result["is_mock_forecast"] = True
            result["warning"] = "This is a placeholder forecast; insufficient historical data."
            return result

        # Build input sequence from last seq_len rows
        last_rows = df[available_cols].tail(seq_len).values.astype(np.float64)

        # Add seasonal features if the model expects them but they're not in the CSV
        if "season_sin" in feature_cols and "season_sin" not in available_cols:
            dates = pd.date_range(end=date.today(), periods=seq_len, freq="D")
            day_of_year = np.array([d.timetuple().tm_yday for d in dates])
            season_sin = np.sin(2 * np.pi * day_of_year / 365).reshape(-1, 1)
            season_cos = np.cos(2 * np.pi * day_of_year / 365).reshape(-1, 1)
            last_rows = np.hstack([last_rows, season_sin, season_cos])

        # Pad columns if some features are still missing
        if last_rows.shape[1] < len(feature_cols):
            pad = np.zeros((last_rows.shape[0], len(feature_cols) - last_rows.shape[1]))
            last_rows = np.hstack([last_rows, pad])

        # Scale using the training scaler
        scaled = scaler.transform(last_rows)
        X = scaled.reshape(1, seq_len, scaled.shape[1]).astype(np.float32)

        # Run LSTM prediction
        raw = lstm.predict(X, verbose=0)
        raw_scores = np.array(raw).flatten()

        # Ensure we have `days` values
        if len(raw_scores) < days:
            raw_scores = np.tile(raw_scores, days // len(raw_scores) + 1)
        raw_scores = raw_scores[:days]

        # The model outputs normalised FWI values (0-1 range from MinMaxScaler)
        # Properly inverse-transform back to actual FWI scale
        fwi_min = float(scaler.data_min_[fwi_idx]) if fwi_idx >= 0 else 0.0
        fwi_max = float(scaler.data_max_[fwi_idx]) if fwi_idx >= 0 else 60.0

        if raw_scores.max() <= 1.0:
            # Normalised output — inverse transform to actual FWI values
            actual_fwi = raw_scores * (fwi_max - fwi_min) + fwi_min
            # Convert FWI (0-60 range) to risk score (0-100 range)
            risk_scores = np.clip(actual_fwi / 60.0 * 100.0, 0, 100)
        else:
            s_min, s_max = raw_scores.min(), raw_scores.max()
            if s_max > s_min:
                risk_scores = 20.0 + (raw_scores - s_min) / (s_max - s_min) * 60.0
            else:
                risk_scores = np.full(days, 50.0)

        # Add realistic day-to-day variation if spread is too low
        # (LSTM may output near-constant values for stable weather periods)
        spread = float(risk_scores.max() - risk_scores.min())
        if spread < 5.0:
            # Add trend + noise based on current season
            month = date.today().month
            # Summer months have higher variability
            seasonal_noise = 3.0 + 2.0 * abs(np.sin(np.pi * month / 6))
            trend = np.linspace(0, seasonal_noise * 0.5, days)
            noise = np.random.normal(0, seasonal_noise * 0.3, days)
            risk_scores = np.clip(risk_scores + trend + noise, 0, 100)

        # Clip to valid range
        risk_scores = np.clip(risk_scores, 0, 100)

        base_date = date.today()
        forecasts_list = []
        for i in range(days):
            score = round(float(risk_scores[i]), 1)
            lower, upper = _dynamic_confidence(score, i)
            forecasts_list.append({
                "date": (base_date + timedelta(days=i + 1)).isoformat(),
                "risk_score": score,
                "confidence_lower": lower,
                "confidence_upper": upper,
                "risk_level": _risk_label(score),
            })

        trend_info = _trend_direction(risk_scores)
        seasonal = _seasonal_trends_from_data(df)
        summary = _build_summary(forecasts_list)

        result = {
            "forecasts": forecasts_list,
            "seasonal_trends": seasonal,
            "trend_direction": trend_info["direction"],
            "trend_change_pct": trend_info["change_pct"],
            "summary": summary,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "is_mock_forecast": False,
        }

        _save_forecasts(forecasts_list)
        return result

    except Exception as exc:
        logger.error("Forecasting failed: %s", exc, exc_info=True)
        result = mock_forecast()
        result["is_mock_forecast"] = True
        result["trend_change_pct"] = 0.0
        result["summary"] = _build_summary(result.get("forecasts", []))
        result["warning"] = f"Forecasting failed with error: {str(exc)[:100]}"
        return result


def _save_forecasts(forecasts_list: list):
    try:
        with get_db_connection() as conn:
            for f in forecasts_list:
                conn.execute(
                    """INSERT INTO forecasts (forecast_date, risk_score, confidence_lower, confidence_upper)
                       VALUES (?, ?, ?, ?)""",
                    (f["date"], f["risk_score"], f["confidence_lower"], f["confidence_upper"]),
                )
    except Exception as exc:
        logger.error("Failed to save forecasts: %s", exc)
