import sqlite3
import time
import logging
import os
from contextlib import contextmanager

logger = logging.getLogger(__name__)

_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)
DATABASE_PATH = os.path.join(_PROJECT_DIR, "database", "forest_fire.db")

# Ensure the database directory exists
os.makedirs(os.path.dirname(DATABASE_PATH), exist_ok=True)

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS classifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    temperature REAL,
    humidity REAL,
    wind_speed REAL,
    rainfall REAL,
    fwi REAL,
    risk_level TEXT,
    confidence REAL,
    model_used TEXT
);

CREATE TABLE IF NOT EXISTS clusters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    latitude REAL,
    longitude REAL,
    cluster_id INTEGER,
    algorithm TEXT,
    hotspot_density REAL
);

CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    predicted_area REAL,
    actual_area REAL,
    mae REAL,
    input_features TEXT
);

CREATE TABLE IF NOT EXISTS forecasts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    forecast_date DATE,
    risk_score REAL,
    confidence_lower REAL,
    confidence_upper REAL
);

CREATE TABLE IF NOT EXISTS detections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    image_path TEXT,
    fire_detected BOOLEAN,
    smoke_detected BOOLEAN,
    confidence REAL,
    bounding_boxes TEXT
);

CREATE TABLE IF NOT EXISTS scenarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    scenario_data TEXT,
    extreme_type TEXT
);

CREATE TABLE IF NOT EXISTS policy_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    document_name TEXT,
    summary TEXT,
    entities TEXT,
    compliance_checklist TEXT
);

CREATE TABLE IF NOT EXISTS agent_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    agent_type TEXT,
    event_type TEXT,
    details TEXT,
    severity TEXT
);
"""


@contextmanager
def get_db_connection():
    """SQLite connection manager with retry logic for locked database."""
    max_attempts = 3
    backoff_delays = [0.5, 1.0, 2.0]

    last_error = None

    for attempt in range(max_attempts):
        conn = None
        try:
            conn = sqlite3.connect(DATABASE_PATH, timeout=10)
            conn.row_factory = sqlite3.Row
            try:
                yield conn
                conn.commit()
            except Exception as e:
                conn.rollback()
                raise e
            finally:
                conn.close()
            return
        except sqlite3.OperationalError as e:
            last_error = e
            if conn:
                try:
                    conn.close()
                except Exception:
                    pass
            if attempt < max_attempts - 1:
                delay = backoff_delays[attempt]
                logger.warning(
                    "Database locked (attempt %d/%d), retrying in %.1fs: %s",
                    attempt + 1, max_attempts, delay, e,
                )
                time.sleep(delay)
            else:
                logger.error("Database operation failed after %d attempts: %s", max_attempts, e)
                raise last_error
        except Exception as e:
            # Non-retryable error (e.g. PermissionError, disk full) — fail immediately
            if conn:
                try:
                    conn.close()
                except Exception:
                    pass
            logger.error("Database error (non-retryable): %s", e)
            raise


def init_database():
    """Create all 8 tables if they do not already exist."""
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.executescript(SCHEMA_SQL)
    logger.info("Database initialised at %s", DATABASE_PATH)
