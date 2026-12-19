"""Gaon walo ke roz ke kaam ke features ke models.

- DirectoryEntry: panchayat/admin ke jode hue sthaniya important number
  (hospital, thana, panchayat, ration dukaan...). Rashtriya helpline
  number routes me sthir list se aate hain.
- ComplaintComment: complaint par baatcheet/update thread. Panchayat ka
  jawab is_official=True ke saath alag dikhta hai.
- MarketplacePost: gaon me bechna-kharidna (fasal, pashu, auzaar, beej).
"""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text

from app.config.database import Base


class DirectoryEntry(Base):
    __tablename__ = "directory_entries"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    category = Column(String(50), default="other")  # hospital|police|panchayat|school|ration|bank|other
    phone = Column(String(20), nullable=False)
    village = Column(String(100), nullable=True)
    note = Column(String(255), nullable=True)
    created_by = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class ComplaintComment(Base):
    __tablename__ = "complaint_comments"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, nullable=False, index=True)
    user_id = Column(Integer, nullable=False, index=True)
    author_name = Column(String(100), nullable=True)
    body = Column(Text, nullable=False)
    is_official = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class MarketplacePost(Base):
    __tablename__ = "marketplace_posts"

    id = Column(Integer, primary_key=True, index=True)
    post_type = Column(String(10), default="sell")  # sell|buy
    title = Column(String(150), nullable=False)
    category = Column(String(50), default="other")  # fasal|pashu|auzaar|beej|other
    price = Column(Float, nullable=True)
    unit = Column(String(30), nullable=True)  # quintal|kg|piece|acre...
    quantity = Column(String(60), nullable=True)
    village = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(20), default="active")  # active|sold|closed
    user_id = Column(Integer, nullable=False, index=True)
    author_name = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
