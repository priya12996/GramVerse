"""OTP email delivery: Brevo HTTP API first, SMTP as fallback.

Why API-first: Render's free web services block outbound SMTP ports
(25/465/587) since Sep 2025, so Gmail SMTP can never work there no
matter how correct the app password is. The Brevo transactional API
runs over HTTPS (port 443), which is not blocked, and its free plan
(300 emails/day) works with a single verified sender address — no
custom domain needed to start.

Env vars:
  BREVO_API_KEY      Brevo API key (secret; set in host env only)
  EMAIL_FROM         verified sender address (falls back to SMTP_EMAIL)
  EMAIL_FROM_NAME    sender display name (default "GramVerse")
  SMTP_EMAIL / SMTP_APP_PASSWORD / SMTP_HOST / SMTP_PORT
                     SMTP fallback for hosts that allow SMTP ports
"""
import asyncio
import json
import logging
import os
import urllib.error
import urllib.request
from email.message import EmailMessage

import aiosmtplib
from dotenv import load_dotenv

from app.config.settings import brevo_configured, email_configured, smtp_configured

load_dotenv()

logger = logging.getLogger("gramverse.email")

BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"


def _otp_text(otp: str) -> str:
    return (
        f"\nHello,\n\nYour GramVerse email verification OTP is:\n\n{otp}\n\n"
        "This OTP is valid for 10 minutes.\n\n"
        "Please do not share this OTP with anyone.\n\nRegards,\nGramVerse Team\n"
    )


def _sender_email() -> str:
    return (os.getenv("EMAIL_FROM") or os.getenv("SMTP_EMAIL") or "").strip()


def _send_via_brevo_sync(recipient_email: str, otp: str) -> None:
    payload = {
        "sender": {
            "name": os.getenv("EMAIL_FROM_NAME", "GramVerse").strip() or "GramVerse",
            "email": _sender_email(),
        },
        "to": [{"email": recipient_email}],
        "subject": "GramVerse - Email Verification OTP",
        "textContent": _otp_text(otp),
    }
    request = urllib.request.Request(
        BREVO_API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": os.getenv("BREVO_API_KEY", "").strip(),
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            if response.status not in (200, 201, 202):
                raise RuntimeError(f"Brevo API returned HTTP {response.status}")
    except urllib.error.HTTPError as exc:
        # Brevo error bodies carry a code/message (e.g. unverified sender);
        # they never contain our API key, so logging the body is safe.
        detail = exc.read().decode("utf-8", "replace")[:300]
        raise RuntimeError(f"Brevo API HTTP {exc.code}: {detail}") from exc


async def _send_via_smtp(recipient_email: str, otp: str) -> None:
    smtp_email = os.getenv("SMTP_EMAIL", "").strip()
    # Gmail shows app passwords in 4-char groups; pasted spaces must not
    # break auth, so strip all whitespace from the password.
    password = "".join(os.getenv("SMTP_APP_PASSWORD", "").split())
    message = EmailMessage()
    message["From"] = smtp_email
    message["To"] = recipient_email
    message["Subject"] = "GramVerse - Email Verification OTP"
    message.set_content(_otp_text(otp))
    await aiosmtplib.send(
        message,
        hostname=os.getenv("SMTP_HOST", "smtp.gmail.com"),
        port=int(os.getenv("SMTP_PORT", "587")),
        start_tls=True,
        username=smtp_email,
        password=password,
        timeout=20,
    )


async def send_otp_email(recipient_email: str, otp: str):
    """Send OTP email. Brevo API first, SMTP fallback. Raises on failure."""
    if not email_configured():
        raise RuntimeError("Email is not configured (set BREVO_API_KEY or SMTP vars)")

    errors = []
    if brevo_configured():
        try:
            await asyncio.to_thread(_send_via_brevo_sync, recipient_email, otp)
            return
        except Exception as exc:  # noqa: BLE001 - fall through to SMTP
            logger.warning("Brevo OTP email failed: %s", exc)
            errors.append(f"brevo: {exc}")
    if smtp_configured():
        try:
            await _send_via_smtp(recipient_email, otp)
            return
        except Exception as exc:  # noqa: BLE001
            # On Render free tier this is expected: SMTP ports are blocked.
            logger.warning("SMTP OTP email failed: %s: %s", type(exc).__name__, exc)
            errors.append(f"smtp: {type(exc).__name__}: {exc}")
    raise RuntimeError("OTP email could not be sent (" + "; ".join(errors) + ")")
