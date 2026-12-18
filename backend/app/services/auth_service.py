
from datetime import datetime, timedelta, timezone
import logging
import secrets

from sqlalchemy.orm import Session

from app.models.user import User
from app.services.security import (
    create_access_token,
    hash_otp,
    hash_password,
    verify_dummy_password,
    verify_otp,
    verify_password,
)
from app.config.settings import demo_login_enabled, demo_mode_enabled
from app.services.email_service import send_otp_email

logger = logging.getLogger("gramverse.auth")

DEMO_EMAIL = "demo@example.com"
DEMO_PASSWORD = "demo1234"  # public demo credential, labelled in UI/README


def generate_otp():
    return f"{secrets.randbelow(1000000):06d}"


async def register_user(data, db: Session):
    # Check whether email already exists
    existing_user = db.query(User).filter(User.email == data.email).first()

    if existing_user:
        return {
            "status": "error",
            "message": "Email already registered"
        }

    # Generate 6-digit OTP
    otp = generate_otp()

    # OTP valid for 10 minutes
    otp_expiry = datetime.now(timezone.utc) + timedelta(minutes=10)

    # Create new user
    new_user = User(
        name=data.name,
        email=data.email,
        password=hash_password(data.password),
        role="citizen",  # never self-assigned: panchayat/admin granted by owner only
        is_active=True,
        otp=hash_otp(otp),  # only the SHA-256 hash is stored
        otp_expiry=otp_expiry.isoformat(),
        is_verified=False
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Demo mode -> return the OTP in the response, clearly labelled, so
    # signup can complete. demo_mode_enabled() is False once a real email
    # route (Brevo API / SMTP) is configured, unless the owner explicitly
    # set DEMO_MODE=true as a temporary fallback while email is broken.
    if demo_mode_enabled():
        return {
            "status": "success",
            "demo_mode": True,
            "demo_otp": otp,
            "message": "Demo mode: use the demo OTP shown to verify.",
            "user": {
                "id": new_user.id,
                "name": new_user.name,
                "email": new_user.email,
                "role": new_user.role,
                "is_verified": new_user.is_verified
            }
        }

    # Send OTP email
    try:
        await send_otp_email(
            recipient_email=new_user.email,
            otp=otp
        )
    except Exception as e:
        logger.warning("Registration OTP email failed: %s", e)
        # Remove user if email could not be sent
        db.delete(new_user)
        db.commit()

        return {
            "status": "error",
            "message": "Registration failed because OTP email could not be sent"
        }

    return {
        "status": "success",
        "message": "Registration successful. OTP sent to your email.",
        "user": {
            "id": new_user.id,
            "name": new_user.name,
            "email": new_user.email,
            "role": new_user.role,
            "is_verified": new_user.is_verified
        }
    }


def login_user(data, db: Session):
    # Find user by email
    user = db.query(User).filter(User.email == data.email).first()

    # Check user and hashed password. Unknown emails still pay the bcrypt
    # cost so response timing does not reveal registered emails.
    if not user:
        verify_dummy_password(data.password)
    if not user or not verify_password(data.password, user.password):
        return {
            "status": "error",
            "message": "Invalid email or password"
        }

    # New users must verify their email first
    if not user.is_verified:
        return {
            "status": "error",
            "message": "Please verify your email using OTP before logging in"
        }

    return {
        "status": "success",
        "message": "Login Successful",
        **create_access_token(user),
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }
    }


def verify_user_otp(email: str, otp: str, db: Session):
    user = db.query(User).filter(User.email == email).first()

    if not user:
        return {
            "status": "error",
            "message": "User not found"
        }

    if user.is_verified:
        return {
            "status": "success",
            "message": "Email already verified"
        }

    if not user.otp or not user.otp_expiry:
        return {
            "status": "error",
            "message": "No OTP found. Please request a new OTP."
        }

    # Convert stored expiry back to datetime
    otp_expiry = datetime.fromisoformat(user.otp_expiry)

    # Check OTP expiry
    if datetime.now(timezone.utc) > otp_expiry:
        return {
            "status": "error",
            "message": "OTP has expired. Please request a new OTP."
        }

    # Check OTP (constant-time compare against the stored hash)
    if not verify_otp(otp, user.otp):
        return {
            "status": "error",
            "message": "Invalid OTP"
        }

    # Verify user
    user.is_verified = True
    user.otp = None
    user.otp_expiry = None

    db.commit()
    db.refresh(user)

    return {
        "status": "success",
        "message": "Email verified successfully",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "is_verified": user.is_verified
        }
    }


def demo_login(db: Session):
    """One-click seeded demo account for recruiters (demo mode only)."""
    if not demo_login_enabled():
        return {"status": "error", "message": "Demo login is disabled (DEMO_LOGIN_ENABLED=false)"}
    user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if not user:
        user = User(
            name="Demo Villager",
            email=DEMO_EMAIL,
            password=hash_password(DEMO_PASSWORD),
            role="citizen",
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.is_verified:
        user.is_verified = True
        db.commit()
    return {
        "status": "success",
        "demo_mode": True,
        "message": "Logged in with the seeded demo account",
        **create_access_token(user),
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
    }


async def resend_otp(email: str, db: Session):
    """Re-issue a verification OTP (10-min expiry). Rate-limited at route."""
    user = db.query(User).filter(User.email == email).first()
    # Same response shape whether or not the account exists / is verified,
    # so this endpoint cannot be used to enumerate registered emails.
    generic = {"status": "success",
               "message": "If this email is registered and unverified, a new OTP has been sent."}
    if not user or user.is_verified:
        return generic
    otp = generate_otp()
    user.otp = hash_otp(otp)
    user.otp_expiry = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    db.commit()
    if demo_mode_enabled():
        return {**generic, "demo_mode": True, "demo_otp": otp,
                "message": "Demo mode: use the demo OTP shown to verify."}
    try:
        await send_otp_email(recipient_email=user.email, otp=otp)
    except Exception as e:
        logger.warning("Resend OTP email failed: %s", e)
        return {"status": "error", "message": "OTP email could not be sent. Please try again."}
    return generic


async def request_password_reset(email: str, db: Session):
    """Email a 6-digit reset OTP. Generic response (no email enumeration)."""
    generic = {"status": "success",
               "message": "Agar ye email registered hai to password reset OTP bhej diya gaya hai."}
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_verified:
        return generic
    otp = generate_otp()
    user.reset_otp = hash_otp(otp)
    user.reset_otp_expiry = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    db.commit()
    if demo_mode_enabled():
        return {**generic, "demo_mode": True, "demo_otp": otp,
                "message": "Demo mode: use the demo OTP shown to reset."}
    try:
        await send_otp_email(recipient_email=user.email, otp=otp)
    except Exception as e:
        logger.warning("Password reset OTP email failed: %s", e)
        return {"status": "error", "message": "OTP email could not be sent. Please try again."}
    return generic


def confirm_password_reset(email: str, otp: str, new_password: str, db: Session):
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.reset_otp or not user.reset_otp_expiry:
        return {"status": "error", "message": "Invalid or expired OTP. Please request a new one."}
    if datetime.now(timezone.utc) > datetime.fromisoformat(user.reset_otp_expiry):
        return {"status": "error", "message": "OTP has expired. Please request a new one."}
    if not verify_otp(otp, user.reset_otp):
        return {"status": "error", "message": "Invalid OTP"}
    user.password = hash_password(new_password)
    user.reset_otp = None
    user.reset_otp_expiry = None
    db.commit()
    return {"status": "success", "message": "Password reset ho gaya. Ab naye password se login karein."}
