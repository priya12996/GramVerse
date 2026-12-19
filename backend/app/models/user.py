
from sqlalchemy import Column, Integer, String, Boolean
from app.config.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password = Column(String(255), nullable=False)
    role = Column(String(50), default="citizen")
    phone = Column(String(20), nullable=True)
    village = Column(String(100), nullable=True)
    is_active = Column(Boolean, default=True)

    # OTP fields
    otp = Column(String(128), nullable=True)  # SHA-256 hash, never plaintext
    otp_expiry = Column(String(50), nullable=True)
    is_verified = Column(Boolean, default=False)
    # Password-reset OTP (separate from signup OTP), hash only.
    reset_otp = Column(String(128), nullable=True)
    reset_otp_expiry = Column(String(50), nullable=True)
    # Mobile (SMS) OTP verification — plug-in ready, live only when a
    # paid SMS provider is configured. Hash only, like the other OTPs.
    sms_otp = Column(String(128), nullable=True)
    sms_otp_expiry = Column(String(50), nullable=True)
    phone_verified = Column(Boolean, default=False)

