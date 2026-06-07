"""Agent service — AlertAgent, DroneAgent, StrategyAgent."""

import json
import logging
import os
from datetime import datetime, timedelta

import numpy as np

from config import settings
from database import get_db_connection
from utils.data_loader import load_historical_weather

logger = logging.getLogger(__name__)

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_SAMPLE_IMAGES_DIR = os.path.join(_BACKEND_DIR, "data", "sample_images")


def _now() -> str:
    return datetime.utcnow().isoformat() + "Z"


def _log_agent_event(agent_type: str, event_type: str, details: dict, severity: str = "info"):
    try:
        with get_db_connection() as conn:
            conn.execute(
                """INSERT INTO agent_logs (agent_type, event_type, details, severity)
                   VALUES (?, ?, ?, ?)""",
                (agent_type, event_type, json.dumps(details), severity),
            )
    except Exception as exc:
        logger.error("Failed to log agent event: %s", exc)


# ---------------------------------------------------------------------------
# AlertAgent
# ---------------------------------------------------------------------------

class AlertAgent:
    """Monitors weather conditions and generates threshold alerts."""

    _THRESHOLDS = {
        "temperature": settings.threshold_temperature,
        "humidity": settings.threshold_humidity,
        "wind_speed": settings.threshold_wind_speed,
        "fwi": settings.threshold_fwi,
    }

    def get_status(self) -> dict:
        conditions = self._get_current_conditions()
        alerts = self._evaluate_thresholds(conditions)

        severity = "info"
        if any(a["severity"] == "critical" for a in alerts):
            severity = "critical"
        elif any(a["severity"] == "warning" for a in alerts):
            severity = "warning"

        result = {
            "status": "active",
            "current_conditions": conditions,
            "thresholds": self._THRESHOLDS,
            "alerts": alerts,
            "timestamp": _now(),
        }

        _log_agent_event("alert", "status_check", {"alert_count": len(alerts)}, severity)
        return result

    def _get_current_conditions(self) -> dict:
        """Replay from historical_weather.csv using time-based index."""
        df = load_historical_weather()
        if df.empty:
            return {
                "temperature": 35.0,
                "humidity": 25.0,
                "wind_speed": 20.0,
                "fwi": 32.0,
            }

        # Use seconds since epoch mod len(df) as a time-based index
        idx = int(datetime.utcnow().timestamp()) % len(df)
        row = df.iloc[idx]

        return {
            "temperature": round(float(row.get("temperature", 35.0)), 1),
            "humidity": round(float(row.get("humidity", 25.0)), 1),
            "wind_speed": round(float(row.get("wind_speed", 20.0)), 1),
            "fwi": round(float(row.get("fwi", 32.0)), 1),
        }

    def _evaluate_thresholds(self, conditions: dict) -> list:
        alerts = []
        now = _now()

        temp = conditions.get("temperature", 0)
        humidity = conditions.get("humidity", 100)
        wind = conditions.get("wind_speed", 0)
        fwi = conditions.get("fwi", 0)

        if temp > self._THRESHOLDS["temperature"]:
            excess = temp - self._THRESHOLDS["temperature"]
            severity = "critical" if excess > 10 else "warning"
            alerts.append({
                "type": "high_temperature",
                "severity": severity,
                "message": f"Temperature exceeds threshold ({temp} °C > {self._THRESHOLDS['temperature']} °C)",
                "timestamp": now,
            })

        if humidity < self._THRESHOLDS["humidity"]:
            deficit = self._THRESHOLDS["humidity"] - humidity
            severity = "critical" if deficit > 15 else "warning"
            alerts.append({
                "type": "low_humidity",
                "severity": severity,
                "message": f"Humidity below threshold ({humidity} % < {self._THRESHOLDS['humidity']} %)",
                "timestamp": now,
            })

        if wind > self._THRESHOLDS["wind_speed"]:
            excess = wind - self._THRESHOLDS["wind_speed"]
            severity = "critical" if excess > 10 else "warning"
            alerts.append({
                "type": "high_wind_speed",
                "severity": severity,
                "message": f"Wind speed exceeds threshold ({wind} m/s > {self._THRESHOLDS['wind_speed']} m/s)",
                "timestamp": now,
            })

        if fwi > self._THRESHOLDS["fwi"]:
            excess = fwi - self._THRESHOLDS["fwi"]
            severity = "critical" if excess > 15 else "warning"
            alerts.append({
                "type": "high_fwi",
                "severity": severity,
                "message": f"Fire Weather Index critical ({fwi} > {self._THRESHOLDS['fwi']})",
                "timestamp": now,
            })

        return alerts


# ---------------------------------------------------------------------------
# DroneAgent
# ---------------------------------------------------------------------------

class DroneAgent:
    """Simulates drone frame processing for smoke detection."""

    _SAMPLE_IMAGES = [
        "fire_sample_1.jpg",
        "fire_sample_2.jpg",
        "smoke_sample_1.jpg",
        "smoke_sample_2.jpg",
        "no_fire_sample.jpg",
    ]

    def get_detections(self) -> dict:
        detections = self._simulate_detections()
        current_frame = self._current_frame()

        result = {
            "detections": detections,
            "current_frame": current_frame,
            "total_detections": len(detections),
            "timestamp": _now(),
        }

        _log_agent_event("drone", "frame_processed", {"detections": len(detections)}, "info")
        return result

    def _simulate_detections(self) -> list:
        rng = np.random.default_rng(seed=int(datetime.utcnow().timestamp()) % 1000)
        detections = []
        base_time = datetime.utcnow()
        for i in range(3):
            confidence = round(float(rng.uniform(0.75, 0.97)), 2)
            smoke = confidence > 0.80
            detections.append({
                "frame_id": 1520 + i,
                "timestamp": (base_time - timedelta(seconds=(3 - i) * 10)).isoformat() + "Z",
                "smoke_detected": smoke,
                "confidence": confidence,
                "coordinates": {
                    "lat": round(36.5 + rng.uniform(-0.01, 0.01), 4),
                    "lon": round(-119.5 + rng.uniform(-0.01, 0.01), 4),
                },
            })
        return detections

    def _current_frame(self) -> str:
        idx = int(datetime.utcnow().timestamp()) % len(self._SAMPLE_IMAGES)
        return f"/api/images/{self._SAMPLE_IMAGES[idx]}"


# ---------------------------------------------------------------------------
# StrategyAgent
# ---------------------------------------------------------------------------

class StrategyAgent:
    """Generates containment recommendations based on alert severity."""

    def get_recommendations(self) -> dict:
        alert_status = AlertAgent().get_status()
        alerts = alert_status.get("alerts", [])
        severity = "info"
        if any(a["severity"] == "critical" for a in alerts):
            severity = "critical"
        elif any(a["severity"] == "warning" for a in alerts):
            severity = "warning"

        recommendations = self._build_recommendations(severity)
        containment_zones = self._build_containment_zones()
        resource_allocation = self._allocate_resources(severity)
        simulated_spread = self._simulate_spread(severity)

        result = {
            "recommendations": recommendations,
            "containment_zones": containment_zones,
            "resource_allocation": resource_allocation,
            "simulated_spread": simulated_spread,
            "timestamp": _now(),
        }

        _log_agent_event("strategy", "recommendations_generated",
                         {"severity": severity, "count": len(recommendations)}, severity)
        return result

    def _build_recommendations(self, severity: str) -> list:
        base = [
            {
                "priority": 1,
                "action": "Deploy fire crews to Zone A",
                "reason": "High-risk cluster detected with elevated FWI",
                "resources": ["3 fire crews", "2 helicopters"],
            },
            {
                "priority": 2,
                "action": "Establish containment line at northern perimeter",
                "reason": "Predicted fire spread direction based on wind data",
                "resources": ["Bulldozers", "Hand crews"],
            },
        ]
        if severity == "critical":
            base.append({
                "priority": 3,
                "action": "Initiate mandatory evacuation for Zone B",
                "reason": "Critical fire weather conditions detected",
                "resources": ["Law enforcement", "Emergency services"],
            })
        return base

    def _build_containment_zones(self) -> list:
        return [
            {
                "zone_id": "A",
                "coordinates": [
                    [36.50, -119.50],
                    [36.52, -119.50],
                    [36.52, -119.48],
                    [36.50, -119.48],
                ],
            }
        ]

    def _allocate_resources(self, severity: str) -> dict:
        if severity == "critical":
            return {"fire_crews": 12, "helicopters": 5, "bulldozers": 4}
        if severity == "warning":
            return {"fire_crews": 8, "helicopters": 3, "bulldozers": 2}
        return {"fire_crews": 4, "helicopters": 1, "bulldozers": 1}

    def _simulate_spread(self, severity: str) -> dict:
        if severity == "critical":
            return {"current_area": 100, "predicted_24h": 350, "predicted_48h": 700}
        if severity == "warning":
            return {"current_area": 100, "predicted_24h": 250, "predicted_48h": 450}
        return {"current_area": 100, "predicted_24h": 150, "predicted_48h": 220}
