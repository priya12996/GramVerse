from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.schemas.user_schema import OTPResend, OTPVerify, UserCreate, UserLogin
from app.services.auth_service import (
    demo_login,
    login_user,
    register_user,
    resend_otp,
    verify_user_otp,
)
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
