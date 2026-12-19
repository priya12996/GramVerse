from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config.database import get_db

from app.schemas.complaint_schema import (
    ComplaintCreate,
    ComplaintResponse,
    ComplaintStatusUpdate,
)
from app.deps import ADMIN_ROLES, get_current_user, get_optional_user, require_roles

from app.models.announcement import ComplaintSupport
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
        photo_data=data.photo_data,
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

def _with_support(db, complaints, user=None):
    """Attach support_count / supported_by_me for the response model."""
    ids = [c.id for c in complaints]
    counts, mine = {}, set()
    if ids:
        for cid, uid in db.query(ComplaintSupport.complaint_id,
                                 ComplaintSupport.user_id).filter(
                ComplaintSupport.complaint_id.in_(ids)).all():
            counts[cid] = counts.get(cid, 0) + 1
            if user and uid == user.id:
                mine.add(cid)
    for c in complaints:
        c.support_count = counts.get(c.id, 0)
        c.supported_by_me = c.id in mine
    return complaints


@router.get("/", response_model=list[ComplaintResponse])
def get_complaints(db: Session = Depends(get_db),
                   current_user=Depends(get_optional_user)):
    complaints = (db.query(Complaint)
                  .order_by(Complaint.id.desc()).limit(100).all())
    return _with_support(db, complaints, current_user)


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

@router.get("/map-markers")
def complaint_map_markers(db: Session = Depends(get_db),
                          current_user=Depends(get_optional_user)):
    """Complaints that have real coordinates, for map markers with photo."""
    rows = (db.query(Complaint)
            .filter(Complaint.latitude.isnot(None),
                    Complaint.longitude.isnot(None))
            .order_by(Complaint.id.desc()).limit(200).all())
    rows = [c for c in rows if c.latitude != 0 and c.longitude != 0]
    _with_support(db, rows, current_user)
    return {"status": "success", "markers": [{
        "id": c.id, "title": c.title, "description": c.description,
        "category": c.category, "status": c.status,
        "location": c.location, "latitude": c.latitude,
        "longitude": c.longitude, "photo_data": c.photo_data,
        "support_count": c.support_count,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    } for c in rows]}


@router.get("/mine", response_model=list[ComplaintResponse])
def my_complaints(db: Session = Depends(get_db),
                  current_user=Depends(get_current_user)):
    rows = (db.query(Complaint)
            .filter(Complaint.user_id == current_user.id)
            .order_by(Complaint.id.desc()).all())
    return _with_support(db, rows, current_user)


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


# ==========================================
# SUPPORT / UPVOTE (login required, toggle)
# ==========================================

@router.post("/{complaint_id}/support")
def toggle_support(complaint_id: int, db: Session = Depends(get_db),
                   current_user=Depends(get_current_user)):
    complaint = db.query(Complaint).filter(
        Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    existing = db.query(ComplaintSupport).filter(
        ComplaintSupport.complaint_id == complaint_id,
        ComplaintSupport.user_id == current_user.id).first()
    if existing:
        db.delete(existing)
        supported = False
    else:
        db.add(ComplaintSupport(complaint_id=complaint_id,
                                user_id=current_user.id))
        supported = True
    db.commit()
    count = db.query(ComplaintSupport).filter(
        ComplaintSupport.complaint_id == complaint_id).count()
    return {"status": "success", "complaint_id": complaint_id,
            "support_count": count, "supported_by_me": supported}


# ==========================================
# COMMENT / UPDATE THREAD
# ==========================================

from pydantic import BaseModel, Field  # noqa: E402

from app.models.villager import ComplaintComment  # noqa: E402


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


def _comment_out(c):
    return {"id": c.id, "complaint_id": c.complaint_id,
            "author_name": c.author_name, "body": c.body,
            "is_official": bool(c.is_official),
            "created_at": c.created_at.isoformat() if c.created_at else None}


@router.get("/{complaint_id}/comments")
def list_comments(complaint_id: int, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(
        Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    rows = (db.query(ComplaintComment)
            .filter(ComplaintComment.complaint_id == complaint_id)
            .order_by(ComplaintComment.id.asc()).limit(200).all())
    return {"status": "success", "complaint_id": complaint_id,
            "comments": [_comment_out(c) for c in rows]}


@router.post("/{complaint_id}/comments")
def add_comment(complaint_id: int, data: CommentCreate,
                db: Session = Depends(get_db),
                current_user=Depends(get_current_user)):
    complaint = db.query(Complaint).filter(
        Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    comment = ComplaintComment(
        complaint_id=complaint_id, user_id=current_user.id,
        author_name=current_user.name, body=data.body.strip(),
        is_official=current_user.role in ADMIN_ROLES)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return _comment_out(comment)
