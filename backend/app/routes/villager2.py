"""Gaon walo ke aur features — real data, sample/nakli data bilkul nahi.

1. Bijli-Paani Outage Board (/outage/): login user report karta hai ki
   bijli/paani gayi hai (type, gaon/area, note). List public hai —
   area-wise recent (24h ke andar ki active) reports + count. Report
   karne wala ya panchayat/admin "theek ho gaya" (resolve) mark karta
   hai. 24h se purani active reports alag `expired` list me jati hain.
2. Khoya-Paya Lost & Found (/lost-found/): pashu/document/mobile/anya —
   khoya ya paya post, gaon, sampark number, description. Sirf post
   karne wala band (mil gaya) ya delete kar sakta hai, dusre ko 403.
3. Blood Donor Directory (/blood-donors/): opt-in register — consent
   checkbox ke bina register nahi hota, kyunki number sabko dikhega.
   Blood group filter se search, call ke liye number list me milta hai.
   Donor khud apni availability badal sakta hai aur record hata sakta
   hai (privacy ke liye panchayat/admin bhi hata sakta hai).

List endpoints public hain; login token bheja jaye to `mine` flag se
frontend ko pata chalta hai ki kaunsi post apni hai. Post/report/
register ke liye login zaroori hai (existing JWT deps).
"""
import re
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.deps import ADMIN_ROLES, get_current_user, get_optional_user
from app.models.villager2 import BloodDonor, LostFoundPost, OutageReport

router = APIRouter(tags=["Villager Features 2"])

PHONE_RE = re.compile(r"^\+?[0-9][0-9 \-]{5,18}$")
BLOOD_GROUPS = ("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")
OUTAGE_EXPIRY_HOURS = 24


def _clean_phone(value: str) -> str:
    value = (value or "").strip()
    if not PHONE_RE.match(value):
        raise ValueError("Please enter a valid phone number (only digits, + and - are allowed)")
    return value


def _iso(dt):
    return dt.isoformat() if dt else None


# ---------------------------------------------------------- outage board
class OutageCreate(BaseModel):
    outage_type: str = Field(pattern="^(bijli|paani)$")
    village: str = Field(min_length=2, max_length=100)
    area: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=500)


def _outage_out(r: OutageReport, user=None, now=None):
    now = now or datetime.utcnow()
    age_hours = (now - r.created_at).total_seconds() / 3600 if r.created_at else 0
    mine = bool(user and r.user_id == user.id)
    return {
        "id": r.id, "outage_type": r.outage_type, "village": r.village,
        "area": r.area, "note": r.note, "status": r.status,
        "author_name": r.author_name, "mine": mine,
        "can_resolve": bool(mine or (user and user.role in ADMIN_ROLES)),
        "expired": r.status == "active" and age_hours > OUTAGE_EXPIRY_HOURS,
        "age_hours": round(age_hours, 1),
        "created_at": _iso(r.created_at),
        "resolved_at": _iso(r.resolved_at),
        "resolved_by_name": r.resolved_by_name,
    }


@router.get("/outage/")
def list_outages(outage_type: str = Query(default=None, max_length=20),
                 village: str = Query(default=None, max_length=100),
                 db: Session = Depends(get_db),
                 user=Depends(get_optional_user)):
    now = datetime.utcnow()
    cutoff = now - timedelta(hours=OUTAGE_EXPIRY_HOURS)
    q = db.query(OutageReport).filter(OutageReport.status == "active")
    if outage_type:
        q = q.filter(OutageReport.outage_type == outage_type)
    if village:
        q = q.filter(OutageReport.village.ilike(f"%{village}%"))
    rows = q.order_by(OutageReport.id.desc()).limit(300).all()
    recent = [r for r in rows if r.created_at and r.created_at >= cutoff]
    expired = [r for r in rows if not r.created_at or r.created_at < cutoff]

    # Area-wise count: "abhi kis area me kitni report hain"
    by_area = {}
    for r in recent:
        key = (r.village, r.area or "")
        entry = by_area.setdefault(key, {
            "village": r.village, "area": r.area, "count": 0,
            "bijli": 0, "paani": 0})
        entry["count"] += 1
        if r.outage_type in ("bijli", "paani"):
            entry[r.outage_type] += 1

    return {
        "status": "success",
        "reports": [_outage_out(r, user, now) for r in recent],
        "expired": [_outage_out(r, user, now) for r in expired[:50]],
        "summary": {
            "active_recent": len(recent),
            "bijli": sum(1 for r in recent if r.outage_type == "bijli"),
            "paani": sum(1 for r in recent if r.outage_type == "paani"),
            "expired_count": len(expired),
            "by_area": sorted(by_area.values(),
                              key=lambda e: -e["count"]),
        },
        "note": "These are reports from villagers themselves. For electricity "
                "complaints, also call 1912.",
    }


@router.post("/outage/")
def create_outage(data: OutageCreate, db: Session = Depends(get_db),
                  current_user=Depends(get_current_user)):
    report = OutageReport(**data.model_dump(), user_id=current_user.id,
                          author_name=current_user.name)
    db.add(report)
    db.commit()
    db.refresh(report)
    return _outage_out(report, current_user)


def _outage_for_action(report_id, db, user):
    report = db.query(OutageReport).filter(
        OutageReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.user_id != user.id and user.role not in ADMIN_ROLES:
        raise HTTPException(
            status_code=403,
            detail="Only the person who reported it or the panchayat/admin can do this")
    return report


@router.patch("/outage/{report_id}/resolve")
def resolve_outage(report_id: int, db: Session = Depends(get_db),
                   current_user=Depends(get_current_user)):
    report = _outage_for_action(report_id, db, current_user)
    report.status = "resolved"
    report.resolved_at = datetime.utcnow()
    report.resolved_by_name = current_user.name
    db.commit()
    db.refresh(report)
    return _outage_out(report, current_user)


@router.delete("/outage/{report_id}")
def delete_outage(report_id: int, db: Session = Depends(get_db),
                  current_user=Depends(get_current_user)):
    report = _outage_for_action(report_id, db, current_user)
    db.delete(report)
    db.commit()
    return {"status": "success", "deleted_id": report_id}


# ------------------------------------------------------------- khoya-paya
class LostFoundCreate(BaseModel):
    post_type: str = Field(pattern="^(khoya|paya)$")
    category: str = Field(default="anya",
                          pattern="^(pashu|document|mobile|anya)$")
    title: str = Field(min_length=3, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    village: str | None = Field(default=None, max_length=100)
    phone: str

    _phone = field_validator("phone")(_clean_phone)


def _lost_found_out(p: LostFoundPost, user=None):
    return {
        "id": p.id, "post_type": p.post_type, "category": p.category,
        "title": p.title, "description": p.description,
        "village": p.village, "phone": p.phone, "status": p.status,
        "author_name": p.author_name,
        "mine": bool(user and p.user_id == user.id),
        "created_at": _iso(p.created_at), "closed_at": _iso(p.closed_at),
    }


@router.get("/lost-found/")
def list_lost_found(post_type: str = Query(default=None, max_length=10),
                    category: str = Query(default=None, max_length=30),
                    include_closed: bool = Query(default=False),
                    db: Session = Depends(get_db),
                    user=Depends(get_optional_user)):
    q = db.query(LostFoundPost)
    if not include_closed:
        q = q.filter(LostFoundPost.status == "active")
    if post_type:
        q = q.filter(LostFoundPost.post_type == post_type)
    if category:
        q = q.filter(LostFoundPost.category == category)
    posts = q.order_by(LostFoundPost.id.desc()).limit(100).all()
    return {"status": "success",
            "posts": [_lost_found_out(p, user) for p in posts],
            "note": "Verify identity before making contact — ask for part of "
                    "the document/mobile number to confirm."}


@router.post("/lost-found/")
def create_lost_found(data: LostFoundCreate, db: Session = Depends(get_db),
                      current_user=Depends(get_current_user)):
    post = LostFoundPost(**data.model_dump(), user_id=current_user.id,
                         author_name=current_user.name)
    db.add(post)
    db.commit()
    db.refresh(post)
    return _lost_found_out(post, current_user)


def _own_lost_found(post_id, db, user):
    post = db.query(LostFoundPost).filter(
        LostFoundPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.user_id != user.id:
        raise HTTPException(status_code=403,
                            detail="Only the person who created this post can do this")
    return post


@router.patch("/lost-found/{post_id}/close")
def close_lost_found(post_id: int, db: Session = Depends(get_db),
                     current_user=Depends(get_current_user)):
    post = _own_lost_found(post_id, db, current_user)
    post.status = "closed"
    post.closed_at = datetime.utcnow()
    db.commit()
    db.refresh(post)
    return _lost_found_out(post, current_user)


@router.delete("/lost-found/{post_id}")
def delete_lost_found(post_id: int, db: Session = Depends(get_db),
                      current_user=Depends(get_current_user)):
    post = _own_lost_found(post_id, db, current_user)
    db.delete(post)
    db.commit()
    return {"status": "success", "deleted_id": post_id}


# ---------------------------------------------------------- blood donors
class BloodDonorCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    blood_group: str
    village: str | None = Field(default=None, max_length=100)
    phone: str
    # validate_default: consent bheja hi na jaye tab bhi validator chale
    # aur register ruk jaye (sirf consent=True par hi record bane).
    consent: bool = Field(default=False, validate_default=True)

    _phone = field_validator("phone")(_clean_phone)

    @field_validator("blood_group")
    @classmethod
    def _blood_group(cls, value):
        value = (value or "").strip().upper().replace(" ", "")
        if value not in BLOOD_GROUPS:
            raise ValueError(
                "Please choose a valid blood group (A+, A-, B+, B-, AB+, AB-, O+, O-)")
        return value

    @field_validator("consent")
    @classmethod
    def _consent(cls, value):
        if value is not True:
            raise ValueError(
                "Consent is required — your name and mobile number will be "
                "visible to everyone in the directory")
        return value


class AvailabilityUpdate(BaseModel):
    available: bool


def _donor_out(d: BloodDonor, user=None):
    return {
        "id": d.id, "name": d.name, "blood_group": d.blood_group,
        "village": d.village, "phone": d.phone,
        "available": bool(d.available),
        "mine": bool(user and d.user_id == user.id),
        "created_at": _iso(d.created_at), "updated_at": _iso(d.updated_at),
    }


@router.get("/blood-donors/")
def list_blood_donors(blood_group: str = Query(default=None, max_length=5),
                      village: str = Query(default=None, max_length=100),
                      available_only: bool = Query(default=False),
                      db: Session = Depends(get_db),
                      user=Depends(get_optional_user)):
    q = db.query(BloodDonor).filter(BloodDonor.consent.is_(True))
    if blood_group:
        q = q.filter(BloodDonor.blood_group ==
                     blood_group.strip().upper().replace(" ", ""))
    if village:
        q = q.filter(BloodDonor.village.ilike(f"%{village}%"))
    if available_only:
        q = q.filter(BloodDonor.available.is_(True))
    # Uplabdh donor pehle, phir naye pehle.
    donors = (q.order_by(BloodDonor.available.desc(), BloodDonor.id.desc())
              .limit(200).all())
    return {"status": "success",
            "donors": [_donor_out(d, user) for d in donors],
            "blood_groups": list(BLOOD_GROUPS),
            "note": "These donors registered themselves and consented to show "
                    "their number. In an emergency, also call the 108 "
                    "ambulance."}


@router.post("/blood-donors/")
def register_blood_donor(data: BloodDonorCreate,
                         db: Session = Depends(get_db),
                         current_user=Depends(get_current_user)):
    # Ek user = ek donor record; dobara register karne par update ho jata hai.
    donor = db.query(BloodDonor).filter(
        BloodDonor.user_id == current_user.id).first()
    if donor:
        donor.name = data.name
        donor.blood_group = data.blood_group
        donor.village = data.village
        donor.phone = data.phone
        donor.consent = True
        donor.available = True
    else:
        donor = BloodDonor(**data.model_dump(), user_id=current_user.id)
        db.add(donor)
    db.commit()
    db.refresh(donor)
    return _donor_out(donor, current_user)


@router.patch("/blood-donors/{donor_id}/availability")
def set_donor_availability(donor_id: int, data: AvailabilityUpdate,
                           db: Session = Depends(get_db),
                           current_user=Depends(get_current_user)):
    donor = db.query(BloodDonor).filter(BloodDonor.id == donor_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail="Donor record not found")
    if donor.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Only the donor can change their own availability")
    donor.available = data.available
    db.commit()
    db.refresh(donor)
    return _donor_out(donor, current_user)


@router.delete("/blood-donors/{donor_id}")
def delete_blood_donor(donor_id: int, db: Session = Depends(get_db),
                       current_user=Depends(get_current_user)):
    donor = db.query(BloodDonor).filter(BloodDonor.id == donor_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail="Donor record not found")
    if (donor.user_id != current_user.id
            and current_user.role not in ADMIN_ROLES):
        raise HTTPException(
            status_code=403,
            detail="Only the donor or the panchayat/admin can remove this record")
    db.delete(donor)
    db.commit()
    return {"status": "success", "deleted_id": donor_id}
