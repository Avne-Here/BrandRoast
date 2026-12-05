import os
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
PRODUCTION = os.getenv("APP_ENV", "development").lower() == "production"


def required_in_production(name, development_default):
    value = os.getenv(name, "").strip()
    if PRODUCTION and not value:
        raise RuntimeError(f"Configure {name} for production.")
    return value or development_default


DATABASE_URL = required_in_production("DATABASE_URL", "postgresql+psycopg://localhost/brandroast")
if DATABASE_URL.startswith(("postgres://", "postgresql://")):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL.split("://", 1)[1]

CORS_ORIGINS = [origin.strip().rstrip("/") for origin in required_in_production(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",") if origin.strip()]
if any(urlsplit(origin).scheme not in ({"https"} if PRODUCTION else {"http", "https"})
       or not urlsplit(origin).netloc or "*" in origin for origin in CORS_ORIGINS):
    raise RuntimeError("Configure explicit frontend origins in CORS_ORIGINS.")
