import os
import logging
import pandas as pd

logger = logging.getLogger(__name__)

# Resolve the data directory relative to this file's location
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(_BACKEND_DIR, "data")

# Fallback column sets for each dataset
_MOCK_COLUMNS = {
    "algerian_fires.csv": [
        "day", "month", "year", "temperature", "humidity", "wind_speed",
        "rainfall", "ffmc", "dmc", "dc", "isi", "bui", "fwi", "classes",
    ],
    "montesinho_fires.csv": [
        "X", "Y", "month", "day", "ffmc", "dmc", "dc", "isi",
        "temp", "rh", "wind", "rain", "area",
    ],
    "nasa_firms.csv": [
        "latitude", "longitude", "brightness", "scan", "track",
        "acq_date", "acq_time", "satellite", "confidence", "frp",
    ],
    "forest_fires_uci.csv": [
        "X", "Y", "month", "day", "ffmc", "dmc", "dc", "isi",
        "temp", "rh", "wind", "rain", "area",
    ],
    "historical_weather.csv": [
        "date", "temperature", "humidity", "wind_speed", "rainfall",
        "pressure", "fwi",
    ],
}


def load_csv(filename: str) -> pd.DataFrame:
    """Load a CSV from backend/data/{filename}.

    Returns a mock DataFrame with the correct columns when the file is missing.
    """
    filepath = os.path.join(DATA_DIR, filename)
    try:
        df = pd.read_csv(filepath)
        logger.info("Loaded %s (%d rows)", filename, len(df))
        return df
    except FileNotFoundError:
        logger.warning("File not found: %s — returning mock DataFrame", filepath)
        columns = _MOCK_COLUMNS.get(filename, ["value"])
        return pd.DataFrame(columns=columns)


def load_algerian_fires() -> pd.DataFrame:
    return load_csv("algerian_fires.csv")


def load_montesinho_fires() -> pd.DataFrame:
    return load_csv("montesinho_fires.csv")


def load_nasa_firms() -> pd.DataFrame:
    return load_csv("nasa_firms.csv")


def load_forest_fires_uci() -> pd.DataFrame:
    return load_csv("forest_fires_uci.csv")


def load_historical_weather() -> pd.DataFrame:
    return load_csv("historical_weather.csv")
