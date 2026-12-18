from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config.database import get_db

from app.schemas.complaint_schema import (
    ComplaintCreate,
    ComplaintResponse,
    ComplaintStatusUpdate,
)
from app.deps import ADMIN_ROLES, get_current_user, get_optional_user, require_roles

from app.models.complaint import Complaint

from app.services.complaint_ai import analyze_complaint


router = APIRouter(
    prefix="/complaints",
    tags=["Complaints"]
)


# ==========================================
# CREATE COMPLAINT
# ==========================================

@router.post("/", response_model=ComplaintResponse)
def create_complaint(
    data: ComplaintCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_optional_user),
):

    # ==========================================
    # AI COMPLAINT ANALYSIS
    # ==========================================

    ai_result = analyze_complaint(
        title=data.title,
        description=data.description,
        category=data.category
    )

    # ==========================================
    # CREATE COMPLAINT
    # ==========================================

    complaint = Complaint(
        title=data.title,
        description=data.description,
        category=data.category,
        location=data.location,
        latitude=data.latitude,
        longitude=data.longitude,
        # Logged-in user's id comes from the verified token, never from
        # the request body (which anyone could spoof).
        user_id=current_user.id if current_user else None,

        # AI fields
        priority=ai_result["priority"],
        severity=ai_result["severity"],
        suggested_action=ai_result["suggested_action"],
        ai_reason=ai_result["ai_reason"]
    )

    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    return complaint


# ==========================================
# GET ALL COMPLAINTS
# ==========================================

@router.get("/", response_model=list[ComplaintResponse])
def get_complaints(
    db: Session = Depends(get_db)
):

    complaints = db.query(Complaint).all()

    return complaints


# ==========================================
# ANALYZE OLD COMPLAINTS
# ==========================================

@router.post("/analyze-existing", dependencies=[Depends(require_roles(*ADMIN_ROLES))])
def analyze_existing_complaints(
    db: Session = Depends(get_db)
):

    # Find complaints that don't have AI analysis yet
    complaints = db.query(Complaint).filter(
        Complaint.priority.is_(None)
    ).all()

    updated_complaints = []

    for complaint in complaints:

        # Run AI analysis
        ai_result = analyze_complaint(
            title=complaint.title,
            description=complaint.description,
            category=complaint.category
        )

        # Update AI fields
        complaint.priority = ai_result["priority"]
        complaint.severity = ai_result["severity"]
        complaint.suggested_action = ai_result["suggested_action"]
        complaint.ai_reason = ai_result["ai_reason"]

        updated_complaints.append({
            "id": complaint.id,
            "title": complaint.title,
            "priority": complaint.priority,
            "severity": complaint.severity,
            "suggested_action": complaint.suggested_action,
            "ai_reason": complaint.ai_reason
        })

    # Save all changes
    db.commit()

    return {
        "message": "Existing complaints analyzed successfully",
        "updated_count": len(updated_complaints),
        "complaints": updated_complaints
    }


# ==========================================
# MY COMPLAINTS (status tracking for the citizen)
# ==========================================

@router.get("/mine", response_model=list[ComplaintResponse])
def my_complaints(db: Session = Depends(get_db),
                  current_user=Depends(get_current_user)):
    return (db.query(Complaint)
            .filter(Complaint.user_id == current_user.id)
            .order_by(Complaint.id.desc()).all())


@router.get("/{complaint_id}", response_model=ComplaintResponse)
def get_complaint(complaint_id: int, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return complaint


# ==========================================
# STATUS UPDATE (panchayat/admin only)
# ==========================================

@router.patch("/{complaint_id}/status", response_model=ComplaintResponse)
def update_complaint_status(complaint_id: int, data: ComplaintStatusUpdate,
                            db: Session = Depends(get_db),
                            _admin=Depends(require_roles(*ADMIN_ROLES))):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    complaint.status = data.status
    if data.status_note is not None:
        complaint.status_note = data.status_note
    db.commit()
    db.refresh(complaint)
    return complaint
