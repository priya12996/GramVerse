from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=3, max_length=2000)
    category: str = Field(default="notice",
                          pattern="^(notice|scheme|event|alert)$")


class AnnouncementResponse(AnnouncementCreate):
    id: int
    author_name: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
