"""Mock responses for ML modules — used as fallbacks when models are unavailable."""

from datetime import datetime, timedelta, date


def _now() -> str:
    return datetime.utcnow().isoformat() + "Z"


def mock_classification() -> dict:
    return {
        "risk_level": "High",
        "confidence": 0.87,
        "model_predictions": {
            "random_forest": "High",
            "xgboost": "High",
            "svm": "Moderate",
            "logistic_regression": "High",
        },
        "model_accuracies": {
            "random_forest": 0.92,
            "xgboost": 0.94,
            "svm": 0.88,
            "logistic_regression": 0.85,
        },
        "confusion_matrix": [
            [45, 3, 1, 0, 0],
            [2, 40, 4, 1, 0],
            [1, 3, 38, 2, 1],
            [0, 1, 2, 35, 3],
            [0, 0, 1, 2, 30],
        ],
        "timestamp": _now(),
        "_mock": True,
    }


def mock_clustering() -> dict:
    clusters = [
        {
            "cluster_id": i,
            "center": {
                "lat": round(36.5 + (i - 2) * 0.15, 4),
                "lon": round(-119.5 + (i - 2) * 0.12, 4),
            },
            "points": 20 + i * 5,
            "avg_brightness": 340 + i * 12,
            "risk_level": ["Low", "Moderate", "High", "High", "Extreme"][i],
        }
        for i in range(5)
    ]
    return {
        "clusters": clusters,
        "statistics": {
            "total_hotspots": 150,
            "high_risk_zones": 3,
            "moderate_risk_zones": 2,
        },
        "heatmap_data": [
            [round(0.1 * ((r + c) % 10), 2) for c in range(10)]
            for r in range(10)
        ],
        "timestamp": _now(),
        "_mock": True,
    }


def mock_prediction() -> dict:
    return {
        "predicted_area": 45.3,
        "confidence_interval": [38.2, 52.4],
        "feature_importance": {
            "temperature": 0.25,
            "dmc": 0.22,
            "dc": 0.18,
            "wind_speed": 0.15,
            "ffmc": 0.12,
            "isi": 0.08,
            "humidity": 0.06,
            "rainfall": 0.04,
        },
        "mae": 12.5,
        "timestamp": _now(),
        "_mock": True,
    }


def mock_forecast() -> dict:
    base_date = date.today()
    risk_scores = [65.0, 70.0, 68.0, 72.0, 75.0, 71.0, 69.0]
    return {
        "forecasts": [
            {
                "date": (base_date + timedelta(days=i + 1)).isoformat(),
                "risk_score": risk_scores[i],
                "confidence_lower": round(risk_scores[i] - 7.0, 1),
                "confidence_upper": round(risk_scores[i] + 7.0, 1),
                "risk_level": "Moderate" if risk_scores[i] < 70 else "High",
            }
            for i in range(7)
        ],
        "seasonal_trends": {
            "spring": 45.0,
            "summer": 75.0,
            "fall": 55.0,
            "winter": 25.0,
        },
        "trend_direction": "increasing",
        "timestamp": _now(),
        "_mock": True,
    }


def mock_detection() -> dict:
    return {
        "fire_detected": True,
        "smoke_detected": True,
        "confidence": 0.92,
        "detections": [
            {"type": "fire",  "bbox": [120, 80, 250, 200], "confidence": 0.94},
            {"type": "smoke", "bbox": [100, 50, 300, 180], "confidence": 0.89},
        ],
        "processed_image_url": "/api/images/processed_mock.jpg",
        "timestamp": _now(),
        "_mock": True,
    }


def mock_scenario() -> dict:
    return {
        "scenario": {
            "temperature": 42.5,
            "humidity": 12.0,
            "wind_speed": 35.0,
            "rainfall": 0.0,
            "fwi": 45.0,
        },
        "extreme_type": "high_temperature_low_humidity",
        "comparison": {
            "real_mean":      {"temperature": 28.5, "humidity": 45.0, "wind_speed": 12.0, "rainfall": 2.1, "fwi": 20.3},
            "generated_mean": {"temperature": 41.2, "humidity": 15.3, "wind_speed": 32.1, "rainfall": 0.2, "fwi": 43.8},
        },
        "distribution_similarity": 0.88,
        "metrics": {
            "danger_score": 82.4,
            "spread_rate_ha_per_hour": 145.2,
            "fwi_percentile": 97.3,
            "feature_deviations_pct": {"temperature": 49.1, "humidity": -73.3, "wind_speed": 191.7, "rainfall": -100.0, "fwi": 121.7},
            "anomaly_flags": {"temperature": True, "humidity": True, "wind_speed": True, "rainfall": False, "fwi": True},
        },
        "classification": {"risk_level": "Extreme", "confidence": 0.94, "model_votes": {}},
        "seed_used": None,
        "timestamp": _now(),
        "_mock": True,
    }


def mock_analysis() -> dict:
    return {
        "summary": (
            "This policy document outlines wildfire prevention strategies "
            "including fuel reduction zones, evacuation planning, and "
            "inter-agency resource coordination for the upcoming fire season."
        ),
        "entities": {
            "organizations": ["CAL FIRE", "USDA Forest Service"],
            "locations": ["California", "Sierra Nevada"],
            "dates": ["2024-01-01", "2024-12-31"],
            "miscellaneous": ["AB 38", "SB 901", "Executive Order N-82-20"],
        },
        "compliance_checklist": [
            {"item": "Fuel reduction zones",          "status": "mentioned"},
            {"item": "Evacuation plans",               "status": "detailed"},
            {"item": "Resource allocation",            "status": "not_mentioned"},
            {"item": "Inter-agency coordination",      "status": "mentioned"},
            {"item": "Public notification procedures", "status": "detailed"},
        ],
        "document_length": 5420,
        "processing_time": 8.5,
        "timestamp": _now(),
        "_mock": True,
    }
