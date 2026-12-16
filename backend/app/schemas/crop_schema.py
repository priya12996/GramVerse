from typing import List, Optional

from pydantic import BaseModel, Field


class CropRequest(BaseModel):
    soil_type: str = Field(min_length=1, max_length=50)
    season: str = Field(min_length=1, max_length=50)
    rainfall_mm: float = Field(ge=0, le=10000)
    location: Optional[str] = Field(default=None, max_length=200)


class CropPredictionResponse(BaseModel):
    crops: List[str]
    risk: str
    note: str
    confidence: float
    result: str
