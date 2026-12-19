import os
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from app.deps import get_current_user
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.schemas.user_schema import (
    OTPResend, OTPVerify, PasswordResetConfirm, PasswordResetRequest,
    ProfileResponse, ProfileUpdate, SmsOtpRequest, SmsOtpVerify,
    UserCreate, UserLogin,
)
from app.services.auth_service import (
    confirm_password_reset,
    demo_login,
    login_user,
    register_user,
    request_password_reset,
    resend_otp,
    verify_user_otp,
)
from app.config.settings import sms_configured
from app.services.security import hash_otp, verify_otp as check_otp_hash
from app.services.sms_service import send_otp_sms
from app.utils.rate_limit import rate_limit

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Per-IP sliding-window limits (in-memory; see app/utils/rate_limit.py).
_register_limit = Depends(rate_limit("register", max_requests=5, window_seconds=900))
_login_limit = Depends(rate_limit("login", max_requests=10, window_seconds=300))
_otp_limit = Depends(rate_limit("verify-otp", max_requests=10, window_seconds=600))
_demo_limit = Depends(rate_limit("demo-login", max_requests=20, window_seconds=300))


@router.post("/register", dependencies=[_register_limit])
async def register(data: UserCreate, db: Session = Depends(get_db)):
    return await register_user(data, db)


@router.post("/login", dependencies=[_login_limit])
def login(data: UserLogin, db: Session = Depends(get_db)):
    return login_user(data, db)


@router.post("/verify-otp", dependencies=[_otp_limit])
def verify_otp(data: OTPVerify, db: Session = Depends(get_db)):
    return verify_user_otp(data.email, data.otp, db)


# Demo login (seeded recruiter account; only when demo mode is enabled)
@router.post("/demo-login", dependencies=[_demo_limit])
def demo_login_route(db: Session = Depends(get_db)):
    return demo_login(db)


@router.post("/resend-otp", dependencies=[_otp_limit])
async def resend_otp_route(data: OTPResend, db: Session = Depends(get_db)):
    return await resend_otp(data.email, db)


@router.post("/forgot-password", dependencies=[_otp_limit])
async def forgot_password(data: PasswordResetRequest, db: Session = Depends(get_db)):
    return await request_password_reset(data.email, db)


@router.post("/reset-password", dependencies=[_otp_limit])
def reset_password(data: PasswordResetConfirm, db: Session = Depends(get_db)):
    return confirm_password_reset(data.email, data.otp, data.new_password, db)


@router.get("/me", response_model=ProfileResponse)
def my_profile(current_user=Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=ProfileResponse)
def update_my_profile(data: ProfileUpdate, db: Session = Depends(get_db),
                      current_user=Depends(get_current_user)):
    # Sirf apni profile; email/role yahan se nahi badalte.
    for field in ("name", "phone", "village"):
        value = getattr(data, field)
        if value is not None:
            setattr(current_user, field, value.strip() or None)
    db.commit(); db.refresh(current_user)
    return current_user


# --- Mobile (SMS) OTP: plug-in ready, NOT live without a paid provider ---
@router.get("/sms-otp/status")
def sms_otp_status():
    configured = sms_configured()
    return {
        "status": "success",
        "configured": configured,
        "provider": os.getenv("SMS_PROVIDER", "").strip().lower() or None,
        "message": ("Mobile OTP is live." if configured else
                    "Mobile OTP is not live yet: it needs a paid SMS "
                    "provider account (MSG91/Twilio/Fast2SMS) with its keys "
                    "set in the backend. Email OTP is the working route."),
    }


def _normalize_phone(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) == 10:
        digits = "91" + digits
    return "+" + digits


@router.post("/sms-otp/request", dependencies=[_otp_limit])
async def request_sms_otp(data: SmsOtpRequest, db: Session = Depends(get_db),
                          current_user=Depends(get_current_user)):
    if not sms_configured():
        raise HTTPException(
            status_code=503,
            detail="Mobile OTP is not live yet: a paid SMS provider "
                   "(MSG91/Twilio/Fast2SMS) must be configured first. "
                   "Please use email OTP.")
    from app.services.auth_service import generate_otp
    otp = generate_otp()
    phone = _normalize_phone(data.phone)
    current_user.phone = phone
    current_user.phone_verified = False
    current_user.sms_otp = hash_otp(otp)
    current_user.sms_otp_expiry = (
        datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    db.commit()
    try:
        await send_otp_sms(phone, otp)
    except Exception:
        raise HTTPException(status_code=502,
                            detail="SMS could not be sent. Please try again.")
    return {"status": "success",
            "message": "OTP sent to your mobile number. Valid for 10 minutes."}


@router.post("/sms-otp/verify", dependencies=[_otp_limit])
def verify_sms_otp(data: SmsOtpVerify, db: Session = Depends(get_db),
                   current_user=Depends(get_current_user)):
    if not current_user.sms_otp or not current_user.sms_otp_expiry:
        raise HTTPException(status_code=400,
                            detail="No mobile OTP found. Please request a new one.")
    if datetime.now(timezone.utc) > datetime.fromisoformat(
            current_user.sms_otp_expiry):
        raise HTTPException(status_code=400,
                            detail="OTP has expired. Please request a new one.")
    if not check_otp_hash(data.otp, current_user.sms_otp):
        raise HTTPException(status_code=400, detail="Invalid OTP")
    current_user.sms_otp = None
    current_user.sms_otp_expiry = None
    current_user.phone_verified = True
    db.commit()
    return {"status": "success", "phone": current_user.phone,
            "phone_verified": True,
            "message": "Mobile number verified."}
