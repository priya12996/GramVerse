from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class VillageBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    district: str = Field(min_length=1, max_length=100)
    state: str = Field(min_length=1, max_length=100)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    population: Optional[int] = Field(default=None, ge=0, le=10000000)
    area: Optional[float] = Field(default=None, ge=0, le=100000)


class VillageCreate(VillageBase):
    pass


class VillageResponse(VillageBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
