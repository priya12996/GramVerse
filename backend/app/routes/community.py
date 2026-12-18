from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.deps import ADMIN_ROLES, get_current_user, require_roles
from app.models.community import CommunityPost, CommunityTask
from app.schemas.community_schema import (
    CommunityPostCreate,
    CommunityPostResponse,
    CommunityTaskCreate,
    CommunityTaskResponse,
    CommunityTaskUpdate,
)

router = APIRouter(prefix="/community", tags=["Community Hub"])


@router.get("/posts", response_model=list[CommunityPostResponse])
def list_posts(db: Session = Depends(get_db)):
    return db.query(CommunityPost).order_by(CommunityPost.id.desc()).all()


@router.post("/posts", response_model=CommunityPostResponse, status_code=201, dependencies=[Depends(get_current_user)])
def create_post(data: CommunityPostCreate, db: Session = Depends(get_db)):
    post = CommunityPost(**data.model_dump())
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


@router.delete("/posts/{post_id}", dependencies=[Depends(require_roles(*ADMIN_ROLES))])
def delete_post(post_id: int, db: Session = Depends(get_db)):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    db.delete(post)
    db.commit()
    return {"status": "success", "message": "Post deleted"}


@router.get("/tasks", response_model=list[CommunityTaskResponse])
def list_tasks(db: Session = Depends(get_db)):
    return db.query(CommunityTask).order_by(CommunityTask.id.desc()).all()


@router.post("/tasks", response_model=CommunityTaskResponse, status_code=201, dependencies=[Depends(get_current_user)])
def create_task(data: CommunityTaskCreate, db: Session = Depends(get_db)):
    task = CommunityTask(**data.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}", response_model=CommunityTaskResponse, dependencies=[Depends(get_current_user)])
def update_task(task_id: int, data: CommunityTaskUpdate, db: Session = Depends(get_db)):
    task = db.query(CommunityTask).filter(CommunityTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/tasks/{task_id}", dependencies=[Depends(require_roles(*ADMIN_ROLES))])
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(CommunityTask).filter(CommunityTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"status": "success", "message": "Task deleted"}
