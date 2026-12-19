from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String, Text, UniqueConstraint
from app.config.database import Base


class Announcement(Base):
    """Real village notice posted by panchayat/admin (replaces sample board)."""
    __tablename__ = "announcements"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    category = Column(String(50), default="notice")  # notice|scheme|event|alert
    author_name = Column(String(100), nullable=True)
    author_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class ComplaintSupport(Base):
    """Ek user ek complaint ko ek hi baar support kar sakta hai."""
    __tablename__ = "complaint_supports"
    __table_args__ = (UniqueConstraint("complaint_id", "user_id",
                                       name="uq_complaint_support_user"),)
    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, nullable=False, index=True)
    user_id = Column(Integer, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
