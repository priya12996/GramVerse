"""Gaon walo ke kaam ke features — real data, sample nahi.

1. Important number directory: rashtriya helpline (asal number) +
   panchayat/admin ke jode sthaniya number (DB se).
2. Fasal calendar: mahine ke hisaab se bovaai/katai/salah (Uttar Bharat,
   khaas taur par UP ke mausam ke anusaar). Salah aam jankari hai,
   sthaniya KVK/kisan salahkaar se pushti karein.
3. Marketplace: bechna-kharidna post DB se real; sirf malik apni post
   sold/delete kar sakta hai.
"""
import re
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.config.database import get_db
from app.deps import ADMIN_ROLES, get_current_user, require_roles
from app.models.villager import DirectoryEntry, MarketplacePost

router = APIRouter(tags=["Villager Features"])

# Asal rashtriya helpline number (Bharat sarkar).
NATIONAL_HELPLINES = [
    {"name": "Emergency (Police/Fire/Ambulance)", "phone": "112",
     "category": "emergency", "note": "Call this first in any emergency"},
    {"name": "Ambulance", "phone": "108", "category": "hospital",
     "note": "Free ambulance service"},
    {"name": "Fire Brigade", "phone": "101", "category": "emergency",
     "note": ""},
    {"name": "Women Helpline", "phone": "181", "category": "women",
     "note": "Safety and support for women"},
    {"name": "Women Police Helpline", "phone": "1091", "category": "women",
     "note": ""},
    {"name": "Child Helpline", "phone": "1098", "category": "children",
     "note": "For children's safety"},
    {"name": "Cyber Fraud Helpline", "phone": "1930", "category": "fraud",
     "note": "Call immediately if you face online fraud"},
    {"name": "Electricity Complaint", "phone": "1912", "category": "electricity",
     "note": "Complaints to the electricity department"},
    {"name": "Farmer Call Centre", "phone": "1800-180-1551",
     "category": "kisan", "note": "Free crop advice, 6 AM - 10 PM"},
    {"name": "PM-KISAN Helpline", "phone": "155261", "category": "kisan",
     "note": "PM-KISAN instalment information"},
    {"name": "Animal Ambulance (UP)", "phone": "1962", "category": "pashu",
     "note": "For sick animals"},
    {"name": "Railway Enquiry", "phone": "139", "category": "travel",
     "note": "Train information"},
]

PHONE_RE = re.compile(r"^\+?[0-9][0-9 \-]{5,18}$")


def _clean_phone(value: str) -> str:
    value = (value or "").strip()
    if not PHONE_RE.match(value):
        raise ValueError("Please enter a valid phone number (only digits, + and - are allowed)")
    return value


# ---------------------------------------------------------------- directory
class DirectoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    category: str = Field(default="other", max_length=50)
    phone: str
    village: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=255)

    _phone = field_validator("phone")(_clean_phone)


def _directory_out(e: DirectoryEntry):
    return {"id": e.id, "name": e.name, "category": e.category,
            "phone": e.phone, "village": e.village, "note": e.note,
            "source": "panchayat"}


@router.get("/directory/")
def get_directory(db: Session = Depends(get_db)):
    local = (db.query(DirectoryEntry)
             .order_by(DirectoryEntry.category, DirectoryEntry.name).all())
    return {"status": "success",
            "helplines": NATIONAL_HELPLINES,
            "local": [_directory_out(e) for e in local],
            "note": "Local numbers are added by the panchayat/admin."}


@router.post("/directory/")
def add_directory_entry(data: DirectoryCreate, db: Session = Depends(get_db),
                        admin=Depends(require_roles(*ADMIN_ROLES))):
    entry = DirectoryEntry(**data.model_dump(), created_by=admin.id)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _directory_out(entry)


@router.patch("/directory/{entry_id}")
def update_directory_entry(entry_id: int, data: DirectoryCreate,
                           db: Session = Depends(get_db),
                           _admin=Depends(require_roles(*ADMIN_ROLES))):
    entry = db.query(DirectoryEntry).filter(
        DirectoryEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    for field, value in data.model_dump().items():
        setattr(entry, field, value)
    db.commit(); db.refresh(entry)
    return _directory_out(entry)


@router.delete("/directory/{entry_id}")
def delete_directory_entry(entry_id: int, db: Session = Depends(get_db),
                           _admin=Depends(require_roles(*ADMIN_ROLES))):
    entry = db.query(DirectoryEntry).filter(
        DirectoryEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    db.delete(entry)
    db.commit()
    return {"status": "success", "deleted_id": entry_id}


# ------------------------------------------------------------ fasal calendar
# Mahina -> (mausam, bovaai, katai, is mahine ke kaam/salah)
CROP_CALENDAR = {
    1: ("Rabi", ["Mustard (late-sown)", "Vegetables (tomato, chilli nursery)"],
        ["Sugarcane harvesting continues"],
        ["Give wheat its second irrigation and second dose of urea (if the first was done at 21-25 days).",
         "Protect from frost: light irrigation/smoke at night, cover potato and mustard.",
         "Check mustard for aphids; if heavy, take advice from the KVK."]),
    2: ("Rabi", ["Prepare for zaid green gram/black gram", "Muskmelon-watermelon (river banks)"],
        ["Mustard harvesting begins (late-sown)"],
        ["Irrigate wheat when the ears emerge.",
         "Prepare for potato digging and storage.",
         "Watch mango blossom for pests; spray only on KVK advice."]),
    3: ("Rabi/Zaid", ["Green gram, black gram, cowpea (zaid)", "Okra, bottle gourd, bitter gourd"],
        ["Mustard, chickpea, lentil harvesting", "Potato digging"],
        ["Stop irrigating wheat as it nears ripening.",
         "Treat seed and sow zaid pulses.",
         "Plan green manure (dhaincha) in fields left empty after harvest."]),
    4: ("Zaid", ["Green gram/black gram (late-sown)", "Fodder (sorghum, maize)"],
        ["Wheat harvesting", "Chickpea/lentil harvesting"],
        ["Store wheat straw safely after harvest, away from fire.",
         "Give livestock shade and clean water in the heat.",
         "Book seed and fertiliser in advance for kharif."]),
    5: ("Zaid", ["Dhaincha (green manure)", "Vegetables (okra, bottle gourd)"],
        ["Green gram harvesting begins"],
        ["Deep-plough fields and expose them to the sun (reduces pests).",
         "Prepare the site and seed for the paddy nursery.",
         "Get soil tested — it tells you the right fertiliser dose."]),
    6: ("Kharif begins", ["Paddy nursery", "Maize, sorghum, pearl millet", "Pigeon pea, green gram"],
        ["Green gram harvesting"],
        ["Sow the paddy nursery when the monsoon arrives (25-30 day seedlings for transplanting).",
         "Repair drains/bunds before the rains so water does not stagnate.",
         "Always treat seed (fungicide + biofertiliser)."]),
    7: ("Kharif", ["Paddy transplanting", "Pearl millet, sesame, soybean", "Vegetables"],
        [],
        ["Transplant paddy on time, 2-3 seedlings per hill.",
         "Apply the first fertiliser dose at transplanting.",
         "Maintain 2-5 cm of water in the field; avoid excess flooding."]),
    8: ("Kharif", ["Vegetables (cauliflower nursery)"],
        ["Maize harvesting begins (early)"],
        ["Apply the second urea dose to paddy at tillering.",
         "Monitor regularly for pests and disease; take a photo to the KVK.",
         "Tie up sugarcane so it does not fall over."]),
    9: ("Kharif / Rabi preparation", ["Prepare mustard nursery", "Vegetables"],
        ["Maize, pearl millet, green gram harvesting"],
        ["Maintain water in paddy when ears emerge.",
         "Arrange seed for rabi (wheat, mustard, chickpea).",
         "Do not burn crop residue after harvest; mix it into the soil."]),
    10: ("Rabi begins", ["Mustard, chickpea, lentil, peas", "Potato sowing begins"],
         ["Paddy harvesting", "Soybean/sesame harvesting"],
         ["Sow mustard and chickpea by the second fortnight of October.",
          "Prepare certified seed and the field for potato.",
          "Prepare fields for wheat after paddy harvest."]),
    11: ("Rabi", ["Wheat sowing (best time)", "Potato, garlic, onion"],
         ["Paddy harvesting continues", "Sugarcane harvesting begins"],
         ["15-25 November is the best time to sow wheat.",
          "Give wheat its first irrigation at 21 days (CRI stage).",
          "Give mustard its first irrigation before flowering."]),
    12: ("Rabi", ["Wheat (late-sown varieties)", "Vegetables"],
         ["Sugarcane harvesting"],
         ["Control weeds in wheat at 30-35 days.",
          "Irrigate lightly if frost is forecast.",
          "Protect livestock from the cold; give green fodder and mineral mixture."]),
}


def crop_calendar(month: int):
    season, sow, harvest, tasks = CROP_CALENDAR[month]
    return {"month": month, "season": season, "bovaai": sow,
            "katai": harvest, "kaam_salah": tasks}


@router.get("/village-info/crop-calendar")
def get_crop_calendar(month: int = Query(default=None, ge=1, le=12)):
    m = month or date.today().month
    return {"status": "success", **crop_calendar(m),
            "note": "This is general advice (North India/UP). Please confirm "
                    "with your local KVK or the Farmer Call Centre on "
                    "1800-180-1551 for your own field."}


# --------------------------------------------------------------- marketplace
class MarketplaceCreate(BaseModel):
    post_type: str = Field(default="sell", pattern="^(sell|buy)$")
    title: str = Field(min_length=3, max_length=150)
    category: str = Field(default="other", max_length=50)
    price: float | None = Field(default=None, ge=0)
    unit: str | None = Field(default=None, max_length=30)
    quantity: str | None = Field(default=None, max_length=60)
    village: str | None = Field(default=None, max_length=100)
    phone: str
    description: str | None = Field(default=None, max_length=1000)

    _phone = field_validator("phone")(_clean_phone)


def _post_out(p: MarketplacePost, user=None):
    return {"id": p.id, "post_type": p.post_type, "title": p.title,
            "category": p.category, "price": p.price, "unit": p.unit,
            "quantity": p.quantity, "village": p.village, "phone": p.phone,
            "description": p.description, "status": p.status,
            "author_name": p.author_name,
            "mine": bool(user and p.user_id == user.id),
            "created_at": p.created_at.isoformat() if p.created_at else None}


@router.get("/marketplace/")
def list_marketplace(category: str = Query(default=None, max_length=50),
                     post_type: str = Query(default=None, max_length=10),
                     db: Session = Depends(get_db)):
    q = db.query(MarketplacePost).filter(MarketplacePost.status == "active")
    if category:
        q = q.filter(MarketplacePost.category == category)
    if post_type:
        q = q.filter(MarketplacePost.post_type == post_type)
    posts = q.order_by(MarketplacePost.id.desc()).limit(100).all()
    return {"status": "success", "posts": [_post_out(p) for p in posts],
            "note": "Inspect the item and confirm the price before paying. "
                    "GramVerse is only an information platform."}


@router.post("/marketplace/")
def create_marketplace_post(data: MarketplaceCreate,
                            db: Session = Depends(get_db),
                            current_user=Depends(get_current_user)):
    post = MarketplacePost(**data.model_dump(), user_id=current_user.id,
                           author_name=current_user.name)
    db.add(post)
    db.commit()
    db.refresh(post)
    return _post_out(post, current_user)


def _own_post(post_id, db, user):
    post = db.query(MarketplacePost).filter(
        MarketplacePost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.user_id != user.id and user.role not in ADMIN_ROLES:
        raise HTTPException(status_code=403,
                            detail="Only the person who created this post can do this")
    return post


@router.patch("/marketplace/{post_id}/sold")
def mark_sold(post_id: int, db: Session = Depends(get_db),
              current_user=Depends(get_current_user)):
    post = _own_post(post_id, db, current_user)
    post.status = "sold"
    db.commit()
    db.refresh(post)
    return _post_out(post, current_user)


@router.delete("/marketplace/{post_id}")
def delete_post(post_id: int, db: Session = Depends(get_db),
                current_user=Depends(get_current_user)):
    post = _own_post(post_id, db, current_user)
    db.delete(post)
    db.commit()
    return {"status": "success", "deleted_id": post_id}
