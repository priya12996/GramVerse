from sqlalchemy import Column, Float, Integer, String, Text, DateTime
from sqlalchemy.sql import func
from app.config.database import Base


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)

    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)

    category = Column(String(100), nullable=False)
    status = Column(String(50), default="pending")

    location = Column(String(255), nullable=True)
    # Real coordinates (browser geolocation or village centre) so the
    # complaint shows as a marker on the village map.
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    # Latest note from panchayat/admin when status changes.
    status_note = Column(Text, nullable=True)
    # Citizen ki bheji photo (compressed data URL, size-capped in schema).
    photo_data = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(),
                        onupdate=func.now())

    user_id = Column(Integer, nullable=True)

    # ==========================================
    # AI ANALYSIS FIELDS
    # ==========================================

    priority = Column(String(20), nullable=True)

    severity = Column(Integer, nullable=True)

    suggested_action = Column(Text, nullable=True)

    ai_reason = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )