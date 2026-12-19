from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.deps import ADMIN_ROLES, require_roles
from app.models.announcement import Announcement
from app.schemas.announcement_schema import (
    AnnouncementCreate, AnnouncementResponse)

router = APIRouter(prefix="/announcements", tags=["Announcements"])


@router.get("/", response_model=list[AnnouncementResponse])
def list_announcements(db: Session = Depends(get_db)):
    return (db.query(Announcement)
            .order_by(Announcement.id.desc()).limit(50).all())


@router.post("/", response_model=AnnouncementResponse)
def create_announcement(data: AnnouncementCreate,
                        db: Session = Depends(get_db),
                        admin=Depends(require_roles(*ADMIN_ROLES))):
    item = Announcement(title=data.title, body=data.body,
                        category=data.category, author_name=admin.name,
                        author_id=admin.id)
    db.add(item); db.commit(); db.refresh(item)
    return item


@router.patch("/{announcement_id}", response_model=AnnouncementResponse)
def update_announcement(announcement_id: int, data: AnnouncementCreate,
                        db: Session = Depends(get_db),
                        _admin=Depends(require_roles(*ADMIN_ROLES))):
    item = db.query(Announcement).filter(
        Announcement.id == announcement_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Announcement not found")
    item.title, item.body, item.category = data.title, data.body, data.category
    db.commit(); db.refresh(item)
    return item


@router.delete("/{announcement_id}")
def delete_announcement(announcement_id: int,
                        db: Session = Depends(get_db),
                        _admin=Depends(require_roles(*ADMIN_ROLES))):
    item = db.query(Announcement).filter(
        Announcement.id == announcement_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.delete(item); db.commit()
    return {"status": "success", "message": "Announcement deleted"}
