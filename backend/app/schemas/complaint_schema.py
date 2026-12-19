from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class ComplaintBase(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=3, max_length=2000)
    category: str = Field(min_length=1, max_length=50)
    location: Optional[str] = Field(default=None, max_length=200)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    # Optional photo as compressed data URL (frontend resizes first).
    photo_data: Optional[str] = Field(default=None, max_length=450000)

    @field_validator("photo_data")
    @classmethod
    def check_photo(cls, v):
        if v is None:
            return v
        if not v.startswith(("data:image/jpeg;base64,",
                             "data:image/png;base64,",
                             "data:image/webp;base64,")):
            raise ValueError("Photo sirf JPEG/PNG/WebP image ho sakti hai")
        return v
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)


class ComplaintCreate(ComplaintBase):
    user_id: Optional[int] = Field(default=None, gt=0)


class ComplaintResponse(ComplaintBase):
    id: int
    status: str
    user_id: Optional[int] = None
    created_at: Optional[datetime] = None
    priority: Optional[str] = None
    severity: Optional[int] = None
    suggested_action: Optional[str] = None
    ai_reason: Optional[str] = None
    status_note: Optional[str] = None
    support_count: int = 0
    supported_by_me: bool = False
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


COMPLAINT_STATUSES = ("pending", "in_progress", "resolved", "rejected")


class ComplaintStatusUpdate(BaseModel):
    status: str = Field(pattern="^(pending|in_progress|resolved|rejected)$")
    status_note: Optional[str] = Field(default=None, max_length=500)
