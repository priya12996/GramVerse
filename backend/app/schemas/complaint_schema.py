from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class ComplaintBase(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=3, max_length=2000)
    category: str = Field(min_length=1, max_length=50)
    location: Optional[str] = Field(default=None, max_length=200)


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

    class Config:
        from_attributes = True
