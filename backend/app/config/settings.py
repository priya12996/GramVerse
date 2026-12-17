import logging
import os
import secrets

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger("gramverse.settings")

APP_NAME = "GramVerse"
APP_VERSION = "1.2.0"
DEBUG = os.getenv("DEBUG", "false").lower() == "true"
API_PREFIX = "/api"

# --- JWT secret -------------------------------------------------------------
# Set JWT_SECRET (preferred) or SECRET_KEY in the host env (Render blueprint
# generates JWT_SECRET automatically). Fail-safe: if neither is set (or a
# known placeholder is used) we generate a random per-process secret instead
# of falling back to a guessable default. Tokens then stop verifying after a
# restart — annoying but safe; demo mode keeps working.
_PLACEHOLDER_SECRETS = {
    "",
    "dev-only-change-me-in-production",
    "change-me-to-a-long-random-string",
}
_env_secret = (os.getenv("JWT_SECRET") or os.getenv("SECRET_KEY") or "").strip()
JWT_SECRET_IS_EPHEMERAL = _env_secret in _PLACEHOLDER_SECRETS
JWT_SECRET = secrets.token_urlsafe(48) if JWT_SECRET_IS_EPHEMERAL else _env_secret
SECRET_KEY = JWT_SECRET  # backwards-compatible alias
if JWT_SECRET_IS_EPHEMERAL:
    logger.warning(
        "JWT_SECRET/SECRET_KEY not set: using an ephemeral per-process secret. "
        "Login tokens will not survive a restart. Set JWT_SECRET in production."
    )
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))  # 24h default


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


def brevo_configured() -> bool:
    """Brevo HTTP API email (HTTPS; works on Render free tier, unlike SMTP)."""
    key = os.getenv("BREVO_API_KEY", "").strip()
    sender = (os.getenv("EMAIL_FROM") or os.getenv("SMTP_EMAIL") or "").strip()
    placeholders = {"", "your-email@example.com", "your-brevo-api-key"}
    return key not in placeholders and sender not in placeholders


def email_configured() -> bool:
    """Any real OTP email route: Brevo API (preferred) or SMTP fallback."""
    return brevo_configured() or smtp_configured()


def demo_mode_enabled() -> bool:
    """Demo OTP is on when no email route is configured, or DEMO_MODE=true.

    DEMO_MODE=true explicitly keeps the on-screen demo OTP even if email
    vars are set — useful as a temporary fallback while email delivery
    is being fixed, so registration never hard-fails. Set DEMO_MODE=false
    once real email delivery is verified to disable it in production.
    """
    explicit = os.getenv("DEMO_MODE", "").strip().lower()
    if explicit in {"true", "1", "yes"}:
        return True
    if explicit in {"false", "0", "no"}:
        return False
    return not email_configured()


SEED_DEMO_DATA = os.getenv("SEED_DEMO_DATA", "true").lower() != "false"


def demo_login_enabled() -> bool:
    """Recruiter demo login, env-controlled separately from OTP demo mode.

    DEMO_LOGIN_ENABLED=true/false wins; unset follows demo_mode_enabled().
    Keep true for recruiters even after real SMTP + DEMO_MODE=false, or set
    false to remove demo login entirely in production.
    """
    explicit = os.getenv("DEMO_LOGIN_ENABLED", "").strip().lower()
    if explicit in {"true", "1", "yes"}:
        return True
    if explicit in {"false", "0", "no"}:
        return False
    return demo_mode_enabled()


def sms_configured() -> bool:
    """Mobile OTP needs a paid SMS provider account (Twilio/MSG91/Fast2SMS).

    There is no free reliable SMS route. Until SMS_PROVIDER + its API key
    env vars are set by the owner, mobile OTP is NOT live; email OTP is the
    real route. See app/services/sms_service.py (plug-in point).
    """
    provider = os.getenv("SMS_PROVIDER", "").strip().lower()
    if provider == "twilio":
        return bool(os.getenv("TWILIO_ACCOUNT_SID") and os.getenv("TWILIO_AUTH_TOKEN") and os.getenv("TWILIO_FROM_NUMBER"))
    if provider == "msg91":
        return bool(os.getenv("MSG91_AUTH_KEY") and os.getenv("MSG91_TEMPLATE_ID"))
    if provider == "fast2sms":
        return bool(os.getenv("FAST2SMS_API_KEY"))
    return False
