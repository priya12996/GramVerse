"""Authentication dependencies: verify the JWT on protected routes.

The frontend already sends `Authorization: Bearer <token>` (see
frontend/src/services/api.js); until now the backend never checked it, so
anyone could create/delete villages, posts and infrastructure without
logging in. These dependencies close that gap:

- get_current_user: login required (401 without a valid token)
- get_optional_user: anonymous allowed, but a token that IS sent must be
  valid, and the complaint is then tied to that user (no spoofed user_id)
- require_roles(...): login + one of the given roles (403 otherwise)
"""
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

import jwt as pyjwt

from app.config.database import get_db
from app.models.user import User
from app.services.security import decode_access_token

ADMIN_ROLES = ("admin", "panchayat", "official")


def _user_from_header(authorization, db):
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Invalid authorization header")
    try:
        payload = decode_access_token(token)
    except pyjwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.query(User).filter(User.id == int(payload.get("sub", 0))).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


def get_optional_user(authorization: str = Header(default=None),
                      db: Session = Depends(get_db)):
    return _user_from_header(authorization, db)


def get_current_user(authorization: str = Header(default=None),
                     db: Session = Depends(get_db)):
    user = _user_from_header(authorization, db)
    if user is None:
        raise HTTPException(status_code=401, detail="Login required")
    return user


def require_roles(*roles):
    def dependency(user=Depends(get_current_user)):
        if user.role not in roles:
            raise HTTPException(
                status_code=403,
                detail="Only the panchayat/admin can perform this action",
            )
        return user
    return dependency
