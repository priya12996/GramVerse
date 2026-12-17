"""SMS OTP plug-in point — NOT live until a paid provider is configured.

Sending an OTP to a user's mobile number requires a paid SMS provider
account (Twilio, MSG91, Fast2SMS, ...). WhatsApp OTP likewise needs a
provider (Meta WhatsApp Business API / Twilio). There is no free reliable
route, so GramVerse's real OTP route is email (SMTP). To enable mobile OTP
later: create a provider account, set SMS_PROVIDER + the provider env vars
(see backend/.env.example) in Render, add a phone column via a migration,
and call send_otp_sms() from the auth flow. Never claim mobile OTP is live
before sms_configured() is true and a real SMS has been received.
"""
import asyncio
import base64
import json
import os
import urllib.parse
import urllib.request

from app.config.settings import sms_configured


async def send_otp_sms(phone_e164: str, otp: str):
    """Send OTP via the configured provider. Raises if none is configured."""
    if not sms_configured():
        raise RuntimeError(
            "SMS provider not configured: mobile OTP is not live. "
            "Set SMS_PROVIDER and provider API keys (paid account required)."
        )
    provider = os.getenv("SMS_PROVIDER", "").strip().lower()
    text = f"Your GramVerse OTP is {otp}. Valid for 10 minutes. Do not share it."

    def _post(url, data, headers):
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status

    if provider == "twilio":
        sid = os.environ["TWILIO_ACCOUNT_SID"]
        auth = base64.b64encode(f"{sid}:{os.environ['TWILIO_AUTH_TOKEN']}".encode()).decode()
        status = await asyncio.to_thread(
            _post,
            f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
            urllib.parse.urlencode(
                {"From": os.environ["TWILIO_FROM_NUMBER"], "To": phone_e164, "Body": text}
            ).encode(),
            {"Authorization": f"Basic {auth}"},
        )
    elif provider == "msg91":
        status = await asyncio.to_thread(
            _post,
            "https://control.msg91.com/api/v5/otp",
            json.dumps({"template_id": os.environ["MSG91_TEMPLATE_ID"],
                        "mobile": phone_e164.lstrip("+"), "otp": otp}).encode(),
            {"authkey": os.environ["MSG91_AUTH_KEY"], "Content-Type": "application/json"},
        )
    elif provider == "fast2sms":
        status = await asyncio.to_thread(
            _post,
            "https://www.fast2sms.com/dev/bulkV2",
            json.dumps({"route": "otp", "variables_values": otp,
                        "numbers": phone_e164.lstrip("+").removeprefix("91")}).encode(),
            {"authorization": os.environ["FAST2SMS_API_KEY"], "Content-Type": "application/json"},
        )
    else:  # pragma: no cover - sms_configured() guards this
        raise RuntimeError(f"Unknown SMS_PROVIDER: {provider}")
    if status >= 400:
        raise RuntimeError(f"SMS provider returned HTTP {status}")
