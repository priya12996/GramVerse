"""Panchayat admin panel API — every route needs a panchayat/admin role.

The panel itself lives in the frontend (/admin); this router gives it one
overview call plus the test-data cleanup action. Notice publishing,
complaint status updates and local-number management reuse the existing
role-checked routes (/announcements, /complaints/{id}/status, /directory).
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.deps import ADMIN_ROLES, require_roles
from app.models.announcement import Announcement
from app.models.complaint import Complaint
from app.models.villager import DirectoryEntry
from app.services.cleanup_service import cleanup_test_complaints

router = APIRouter(prefix="/admin", tags=["Panchayat Admin"])


def _complaint_out(c):
    return {
        "id": c.id, "title": c.title, "description": c.description,
        "category": c.category, "status": c.status,
        "status_note": c.status_note, "location": c.location,
        "latitude": c.latitude, "longitude": c.longitude,
        "has_photo": bool(c.photo_data), "user_id": c.user_id,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.get("/overview")
def admin_overview(db: Session = Depends(get_db),
                   admin=Depends(require_roles(*ADMIN_ROLES))):
    complaints = (db.query(Complaint)
                  .order_by(Complaint.id.desc()).limit(100).all())
    announcements = (db.query(Announcement)
                     .order_by(Announcement.id.desc()).limit(50).all())
    directory = (db.query(DirectoryEntry)
                 .order_by(DirectoryEntry.category, DirectoryEntry.name).all())
    by_status = {}
    for c in complaints:
        by_status[c.status] = by_status.get(c.status, 0) + 1
    return {
        "status": "success",
        "admin": {"name": admin.name, "role": admin.role},
        "counts": {
            "complaints": len(complaints),
            "complaints_by_status": by_status,
            "announcements": len(announcements),
            "local_numbers": len(directory),
        },
        "complaints": [_complaint_out(c) for c in complaints],
        "announcements": [{
            "id": a.id, "title": a.title, "body": a.body,
            "category": a.category, "author_name": a.author_name,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        } for a in announcements],
        "local_numbers": [{
            "id": e.id, "name": e.name, "category": e.category,
            "phone": e.phone, "village": e.village, "note": e.note,
        } for e in directory],
    }


@router.post("/cleanup-test-complaints")
def cleanup(db: Session = Depends(get_db),
            _admin=Depends(require_roles(*ADMIN_ROLES))):
    """Delete only explicit test/E2E and exact seeded sample complaints."""
    result = cleanup_test_complaints(db)
    return {"status": "success", **result}
