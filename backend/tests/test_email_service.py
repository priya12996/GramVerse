"""Email OTP delivery tests: Brevo API first, SMTP fallback, demo fallback.

Run from backend/:  python -m unittest discover -s tests -v
No network or real secrets: HTTP/SMTP are mocked, env values are dummies.
"""
import asyncio
import json
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.config import settings  # noqa: E402
from app.services import email_service  # noqa: E402

EMAIL_ENV = {
    "BREVO_API_KEY": "dummy-brevo-key",
    "EMAIL_FROM": "sender@example.com",
    "SMTP_EMAIL": "sender@example.com",
    "SMTP_APP_PASSWORD": "abcd efgh ijkl mnop",  # Gmail-style grouped spaces
}


class FakeResponse:
    status = 201

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class EmailServiceTests(unittest.TestCase):
    def run_send(self):
        return asyncio.run(email_service.send_otp_email("user@example.com", "123456"))

    def test_brevo_api_used_first_with_sender_and_otp(self):
        captured = {}

        def fake_urlopen(request, timeout=None):
            captured["url"] = request.full_url
            captured["headers"] = dict(request.header_items())
            captured["payload"] = json.loads(request.data.decode())
            return FakeResponse()

        with mock.patch.dict(os.environ, EMAIL_ENV, clear=False), \
                mock.patch("urllib.request.urlopen", fake_urlopen), \
                mock.patch("aiosmtplib.send", new=mock.AsyncMock()) as smtp_send:
            self.run_send()
        self.assertEqual(captured["url"], "https://api.brevo.com/v3/smtp/email")
        self.assertEqual(captured["payload"]["sender"]["email"], "sender@example.com")
        self.assertEqual(captured["payload"]["to"], [{"email": "user@example.com"}])
        self.assertIn("123456", captured["payload"]["textContent"])
        smtp_send.assert_not_called()

    def test_smtp_fallback_strips_app_password_spaces(self):
        env = {k: v for k, v in EMAIL_ENV.items() if k != "BREVO_API_KEY"}
        with mock.patch.dict(os.environ, env, clear=False), \
                mock.patch.dict(os.environ, {"BREVO_API_KEY": ""}), \
                mock.patch("aiosmtplib.send", new=mock.AsyncMock()) as smtp_send:
            self.run_send()
        self.assertEqual(smtp_send.call_args.kwargs["password"], "abcdefghijklmnop")
        self.assertEqual(smtp_send.call_args.kwargs["port"], 587)

    def test_brevo_failure_falls_back_to_smtp(self):
        with mock.patch.dict(os.environ, EMAIL_ENV, clear=False), \
                mock.patch("urllib.request.urlopen", side_effect=OSError("boom")), \
                mock.patch("aiosmtplib.send", new=mock.AsyncMock()) as smtp_send:
            self.run_send()
        smtp_send.assert_called_once()

    def test_unconfigured_email_raises(self):
        with mock.patch.dict(os.environ, {"BREVO_API_KEY": "", "SMTP_EMAIL": "",
                                          "SMTP_APP_PASSWORD": "", "EMAIL_FROM": ""}):
            with self.assertRaises(RuntimeError):
                self.run_send()

    def test_demo_mode_explicit_true_is_a_real_fallback(self):
        # DEMO_MODE=true must keep on-screen demo OTP working even when
        # email vars are set but delivery is broken (e.g. Render SMTP block).
        with mock.patch.dict(os.environ, {**EMAIL_ENV, "DEMO_MODE": "true"}):
            self.assertTrue(settings.demo_mode_enabled())
        with mock.patch.dict(os.environ, {**EMAIL_ENV, "DEMO_MODE": "false"}):
            self.assertFalse(settings.demo_mode_enabled())
        with mock.patch.dict(os.environ, {**EMAIL_ENV, "DEMO_MODE": ""}):
            self.assertFalse(settings.demo_mode_enabled())


if __name__ == "__main__":
    unittest.main()
