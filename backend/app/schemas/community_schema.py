from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

_CATEGORY = Field(default="Community", min_length=1, max_length=50)
_PRIORITY = Field(default="Medium", pattern="^(Low|Medium|High)$")


class CommunityPostCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=2000)
    category: str = _CATEGORY
    author_name: Optional[str] = Field(default=None, max_length=100)


class CommunityPostResponse(CommunityPostCreate):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class CommunityTaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = _CATEGORY
    priority: str = _PRIORITY


class CommunityTaskUpdate(BaseModel):
    done: Optional[bool] = None
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    category: Optional[str] = Field(default=None, min_length=1, max_length=50)
    priority: Optional[str] = Field(default=None, pattern="^(Low|Medium|High)$")


class CommunityTaskResponse(CommunityTaskCreate):
    id: int
    done: bool
    created_at: datetime

    class Config:
        from_attributes = True
