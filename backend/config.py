from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # Server
    host: str = "127.0.0.1"
    port: int = 8000

    # CORS
    cors_origins: List[str] = ["http://localhost:5173"]

    # Fire risk thresholds (used by AlertAgent and ClassificationService)
    threshold_temperature: float = 30.0
    threshold_humidity: float = 30.0
    threshold_wind_speed: float = 15.0
    threshold_fwi: float = 25.0

    # FWI risk level boundaries (used by ClassificationService)
    fwi_low: float = 5.0
    fwi_moderate: float = 15.0
    fwi_high: float = 25.0
    fwi_extreme: float = 40.0

    # Forecast risk score thresholds (used by ForecastingService)
    # Risk scores are 0-100 scale; thresholds map to FWI system standards
    forecast_risk_no_risk: float = 20.0  # Score < 20
    forecast_risk_low: float = 35.0      # Score 20-34
    forecast_risk_moderate: float = 55.0 # Score 35-54
    forecast_risk_high: float = 75.0     # Score 55-74
    # Score >= 75 = Extreme

    # Forecast confidence interval margin (baseline in points)
    forecast_confidence_margin: float = 7.0

    # Logging
    logs_dir: str = "logs"
    log_level: str = "INFO"
    log_file: str = "logs/error.log"

    # Groq (active LLM provider)
    groq_api_key: str = ""

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
