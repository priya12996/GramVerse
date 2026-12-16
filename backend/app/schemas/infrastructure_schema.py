from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class InfrastructureBase(BaseModel):
    village_id: int = Field(gt=0)
    type: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=200)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    status: Optional[str] = Field(default=None, max_length=50)
    risk_score: Optional[float] = Field(default=None, ge=0, le=100)
    description: Optional[str] = Field(default=None, max_length=1000)


class InfrastructureCreate(InfrastructureBase):
    pass


class InfrastructureResponse(InfrastructureBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
