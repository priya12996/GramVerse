"""Password hashing (bcrypt via passlib), JWT issuing/verification, OTP hashing.

Passwords are never stored or compared in plaintext. OTPs are stored only as
SHA-256 hashes and compared in constant time.
"""
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from passlib.context import CryptContext

from app.config.settings import JWT_ALGORITHM, JWT_EXPIRE_MINUTES, JWT_SECRET

# bcrypt hashes the password with a per-password salt; cost factor is
# passlib's default (12 rounds). Note bcrypt only uses the first 72 bytes,
# so the API schema caps passwords at 72 characters.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Verified against when the account does not exist, so login response time
# does not reveal whether an email is registered.
_DUMMY_HASH = pwd_context.hash(secrets.token_urlsafe(24))


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def verify_dummy_password(plain_password: str) -> None:
    """Spend the same bcrypt time as a real check (timing-attack defence)."""
    try:
        pwd_context.verify(plain_password, _DUMMY_HASH)
    except Exception:
        pass


def hash_otp(otp: str) -> str:
    return hashlib.sha256(otp.encode("utf-8")).hexdigest()


def verify_otp(otp: str, stored_hash: str) -> bool:
    return secrets.compare_digest(hash_otp(otp), stored_hash or "")


def create_access_token(user) -> dict:
    """Signed JWT (HS256) with expiry; secret comes from the environment."""
    now = datetime.now(timezone.utc)
    expires = now + timedelta(minutes=JWT_EXPIRE_MINUTES)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "iat": now,
        "exp": expires,
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": JWT_EXPIRE_MINUTES * 60,
    }


def decode_access_token(token: str) -> dict:
    """Raises jwt.PyJWTError on bad signature / expired token."""
    return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
