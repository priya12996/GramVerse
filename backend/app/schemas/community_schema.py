from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class CommunityPostCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=2000)
    category: str = "Community"
    author_name: Optional[str] = None


class CommunityPostResponse(CommunityPostCreate):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class CommunityTaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = "Community"
    priority: str = "Medium"


class CommunityTaskUpdate(BaseModel):
    done: Optional[bool] = None
    title: Optional[str] = Field(default=None, max_length=200)
    category: Optional[str] = None
    priority: Optional[str] = None


class CommunityTaskResponse(CommunityTaskCreate):
    id: int
    done: bool
    created_at: datetime

    class Config:
        from_attributes = True
