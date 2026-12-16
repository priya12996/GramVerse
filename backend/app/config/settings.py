import os

from dotenv import load_dotenv

load_dotenv()

APP_NAME = "GramVerse"
APP_VERSION = "1.1.0"
DEBUG = os.getenv("DEBUG", "false").lower() == "true"
API_PREFIX = "/api"
SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me-in-production")


def _normalize_database_url(url: str) -> str:
    """Accept Neon/Render/Heroku-style URLs and pin the psycopg driver."""
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


DATABASE_URL = _normalize_database_url(
    os.getenv("DATABASE_URL", "sqlite:///./gramverse.db")
)

# CORS: localhost defaults + comma-separated CORS_ORIGINS env.
# Vercel preview/production domains are allowed via regex in main.py.
_default_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
_env_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
CORS_ORIGINS = list(dict.fromkeys(_default_origins + _env_origins))
CORS_ORIGIN_REGEX = r"https://[a-z0-9-]+\.vercel\.app"


def smtp_configured() -> bool:
    email = os.getenv("SMTP_EMAIL", "").strip()
    password = os.getenv("SMTP_APP_PASSWORD", "").strip()
    placeholders = {"", "your-email@example.com", "your-smtp-app-password"}
    return email not in placeholders and password not in placeholders


def demo_mode_enabled() -> bool:
    """Demo login/OTP is on when SMTP is absent, or DEMO_MODE=true explicitly.

    Set DEMO_MODE=false with real SMTP configured to disable it in production.
    """
    explicit = os.getenv("DEMO_MODE", "").strip().lower()
    if explicit in {"true", "1", "yes"}:
        return True
    if explicit in {"false", "0", "no"}:
        return False
    return not smtp_configured()


SEED_DEMO_DATA = os.getenv("SEED_DEMO_DATA", "true").lower() != "false"
