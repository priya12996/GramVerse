from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class OutageBase(BaseModel):
    area: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)


class OutageCreate(OutageBase):
    reported_by: Optional[int] = Field(default=None, gt=0)


class OutageResponse(OutageBase):
    id: int
    status: str
    reported_by: Optional[int] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class OutageStatusUpdate(BaseModel):
    status: str = Field(min_length=1, max_length=50)
