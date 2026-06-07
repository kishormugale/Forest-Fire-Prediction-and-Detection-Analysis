"""Chat service — Groq-powered fire risk assistant with live dashboard context.

Uses Groq's OpenAI-compatible API with llama-3.3-70b-versatile.
Free tier: 14,400 requests/day, 500,000 tokens/day — no billing required.
"""

import logging
from datetime import datetime
from typing import List, Dict

from openai import OpenAI

from config import settings
from utils.data_loader import load_historical_weather

logger = logging.getLogger(__name__)

_GROQ_BASE_URL = "https://api.groq.com/openai/v1"
_MODEL = "llama-3.3-70b-versatile"

_SYSTEM_PROMPT = """You are FireGuard AI, an expert fire risk analyst assistant for the Forest Fire Analytics Dashboard.

You have deep knowledge of:
- Fire Weather Index (FWI) system and its components (FFMC, DMC, DC, ISI, BUI, FWI)
- Forest fire behavior, spread prediction, and containment strategies
- Weather conditions affecting fire risk (temperature, humidity, wind speed, rainfall)
- Fire risk classification (No Risk, Low, Moderate, High, Extreme)
- Satellite-based fire detection and clustering analysis
- Wildfire policy and emergency management

You have access to the current live dashboard data provided in each message.

Guidelines:
- Be concise, accurate, and actionable
- Always reference the live data when relevant
- Use metric units (°C, m/s, mm, ha)
- For critical fire conditions, emphasize urgency clearly
- If asked about something outside fire/weather/dashboard scope, politely redirect
- Keep responses focused — 2-4 sentences for simple questions, structured lists for complex ones
"""


def _get_live_context() -> str:
    """Build a live context string from current dashboard data."""
    try:
        df = load_historical_weather()
        if not df.empty:
            idx      = int(datetime.utcnow().timestamp()) % len(df)
            row      = df.iloc[idx]
            temp     = round(float(row.get("temperature", 35.0)), 1)
            humidity = round(float(row.get("humidity",    25.0)), 1)
            wind     = round(float(row.get("wind_speed",  20.0)), 1)
            fwi      = round(float(row.get("fwi",         32.0)), 1)

            if fwi >= 40:   risk = "EXTREME"
            elif fwi >= 25: risk = "HIGH"
            elif fwi >= 15: risk = "MODERATE"
            elif fwi >= 5:  risk = "LOW"
            else:           risk = "NO RISK"

            alerts = []
            if temp     > 30: alerts.append(f"High temperature ({temp}°C)")
            if humidity < 30: alerts.append(f"Low humidity ({humidity}%)")
            if wind     > 15: alerts.append(f"High wind ({wind} m/s)")
            if fwi      > 25: alerts.append(f"Critical FWI ({fwi})")

            return (
                f"\n[LIVE DASHBOARD DATA - {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}]\n"
                f"Current Conditions:\n"
                f"  - Temperature: {temp}°C\n"
                f"  - Humidity: {humidity}%\n"
                f"  - Wind Speed: {wind} m/s\n"
                f"  - Fire Weather Index (FWI): {fwi}\n"
                f"  - Overall Risk Level: {risk}\n"
                f"Active Alerts: {', '.join(alerts) if alerts else 'None'}\n"
            )
    except Exception as e:
        logger.warning("Could not load live context: %s", e)

    return (
        f"\n[LIVE DASHBOARD DATA - {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}]\n"
        "Live data temporarily unavailable.\n"
    )


async def chat(message: str, history: List[Dict]) -> dict:
    """Send a message to Groq (Llama 3.3 70B) with live dashboard context."""
    if not settings.groq_api_key:
        return {
            "reply": "Groq API key not configured. Please set GROQ_API_KEY in the backend .env file.",
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

    try:
        client = OpenAI(
            api_key=settings.groq_api_key,
            base_url=_GROQ_BASE_URL,
        )

        # Build messages: system → history (last 10) → current user message
        messages = [{"role": "system", "content": _SYSTEM_PROMPT}]

        for msg in history[-10:]:
            role = "user" if msg["role"] == "user" else "assistant"
            messages.append({"role": role, "content": msg["content"]})

        # Inject live dashboard context into the current message
        live_context = _get_live_context()
        messages.append({"role": "user", "content": f"{live_context}\nUser question: {message}"})

        response = client.chat.completions.create(
            model=_MODEL,
            messages=messages,
            max_tokens=1024,
            temperature=0.7,
        )

        reply = response.choices[0].message.content
        logger.info("Groq response: %d chars", len(reply))

        return {
            "reply": reply,
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

    except Exception as exc:
        logger.error("Groq chat failed: %s", exc, exc_info=True)
        err_str = str(exc).lower()
        if "rate" in err_str or "quota" in err_str or "429" in err_str:
            return {
                "reply": "⚠️ The AI is temporarily rate-limited. Please wait a moment and try again.",
                "timestamp": datetime.utcnow().isoformat() + "Z",
            }
        raise
