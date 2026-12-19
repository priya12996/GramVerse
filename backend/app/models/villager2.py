"""Gaon walo ke aur roz ke kaam ke features ke models (dusra batch).

- OutageReport: bijli/paani gayi hai — gaon wale report karte hain,
  report karne wala ya panchayat/admin "theek ho gaya" mark karta hai.
  24 ghante se purani active report expired mani jati hai (route me).
- LostFoundPost: khoya-paya (pashu, document, mobile, anya). Sirf post
  karne wala band/delete kar sakta hai.
- BloodDonor: opt-in blood donor directory. Consent ke bina register
  nahi hota; number sabko dikhta hai isliye consent zaroori hai.
  Ek user ka ek hi donor record (dobara register = update).
"""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text

from app.config.database import Base


class OutageReport(Base):
    __tablename__ = "outage_reports"

    id = Column(Integer, primary_key=True, index=True)
    outage_type = Column(String(20), nullable=False)  # bijli|paani
    village = Column(String(100), nullable=False)
    area = Column(String(100), nullable=True)  # mohalla/ward/area
    note = Column(Text, nullable=True)
    status = Column(String(20), default="active")  # active|resolved
    user_id = Column(Integer, nullable=False, index=True)
    author_name = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    resolved_at = Column(DateTime, nullable=True)
    resolved_by_name = Column(String(100), nullable=True)


class LostFoundPost(Base):
    __tablename__ = "lost_found_posts"

    id = Column(Integer, primary_key=True, index=True)
    post_type = Column(String(10), nullable=False)  # khoya|paya
    category = Column(String(30), default="anya")  # pashu|document|mobile|anya
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    village = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=False)
    status = Column(String(20), default="active")  # active|closed
    user_id = Column(Integer, nullable=False, index=True)
    author_name = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    closed_at = Column(DateTime, nullable=True)


class BloodDonor(Base):
    __tablename__ = "blood_donors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    blood_group = Column(String(5), nullable=False, index=True)  # A+|O-|...
    village = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=False)
    # Consent ke bina record banta hi nahi (route validator rokta hai);
    # ye column isliye hai ki record me saaf dikhe ki sahmati di gayi thi.
    consent = Column(Boolean, default=False, nullable=False)
    available = Column(Boolean, default=True)  # abhi khoon de sakta hai ya nahi
    user_id = Column(Integer, nullable=False, unique=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow, nullable=False)
