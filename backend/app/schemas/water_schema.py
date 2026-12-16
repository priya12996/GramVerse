from typing import Optional

from pydantic import BaseModel, Field


class WaterRequest(BaseModel):
    rainfall_mm: float = Field(ge=0, le=10000)
    current_level_percent: float = Field(ge=0, le=100)
    population: Optional[int] = Field(default=None, ge=0, le=10000000)
    location: Optional[str] = Field(default=None, max_length=200)


class WaterPredictionResponse(BaseModel):
    projected_level: float
    risk: str
    note: str
    confidence: float
    result: str
