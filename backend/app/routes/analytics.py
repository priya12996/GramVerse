from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.services.analytics_service import get_risk_overview, get_summary

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary")
def summary(db: Session = Depends(get_db)):
    return get_summary(db)


@router.get("/risk-overview")
def risk_overview(db: Session = Depends(get_db)):
    """Village risk + health computed from live complaints/outage reports."""
    return get_risk_overview(db)