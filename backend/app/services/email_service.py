import os
from email.message import EmailMessage

import aiosmtplib
from dotenv import load_dotenv

from app.config.settings import smtp_configured

load_dotenv()


async def send_otp_email(recipient_email: str, otp: str):
    """Send OTP via SMTP. Raises if SMTP is not configured (demo mode handles that)."""
    if not smtp_configured():
        raise RuntimeError("SMTP is not configured")
    smtp_email = os.getenv("SMTP_EMAIL")
    message = EmailMessage()
    message["From"] = smtp_email
    message["To"] = recipient_email
    message["Subject"] = "GramVerse - Email Verification OTP"
    message.set_content(
        f"\nHello,\n\nYour GramVerse email verification OTP is:\n\n{otp}\n\n"
        "This OTP is valid for 10 minutes.\n\n"
        "Please do not share this OTP with anyone.\n\nRegards,\nGramVerse Team\n"
    )
    await aiosmtplib.send(
        message,
        hostname=os.getenv("SMTP_HOST", "smtp.gmail.com"),
        port=int(os.getenv("SMTP_PORT", "587")),
        start_tls=True,
        username=smtp_email,
        password=os.getenv("SMTP_APP_PASSWORD"),
    )
