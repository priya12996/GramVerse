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
     "category": "emergency", "note": "Kisi bhi aapat sthiti me sabse pehle"},
    {"name": "Ambulance", "phone": "108", "category": "hospital",
     "note": "Muft ambulance seva"},
    {"name": "Fire Brigade (Aag)", "phone": "101", "category": "emergency",
     "note": ""},
    {"name": "Mahila Helpline", "phone": "181", "category": "women",
     "note": "Mahilaon ki suraksha/sahayta"},
    {"name": "Mahila Police Helpline", "phone": "1091", "category": "women",
     "note": ""},
    {"name": "Child Helpline", "phone": "1098", "category": "children",
     "note": "Bacchon ki suraksha ke liye"},
    {"name": "Cyber Fraud Helpline", "phone": "1930", "category": "fraud",
     "note": "Online thagi ho to turant call karein"},
    {"name": "Bijli Shikayat", "phone": "1912", "category": "electricity",
     "note": "Bijli vibhag ki shikayat"},
    {"name": "Kisan Call Centre", "phone": "1800-180-1551",
     "category": "kisan", "note": "Fasal ki muft salah, subah 6 – raat 10"},
    {"name": "PM-KISAN Helpline", "phone": "155261", "category": "kisan",
     "note": "PM-KISAN kisht ki jankari"},
    {"name": "Pashu Ambulance (UP)", "phone": "1962", "category": "pashu",
     "note": "Bimar pashu ke liye"},
    {"name": "Railway Jankari", "phone": "139", "category": "travel",
     "note": "Train ki jankari"},
]

PHONE_RE = re.compile(r"^\+?[0-9][0-9 \-]{5,18}$")


def _clean_phone(value: str) -> str:
    value = (value or "").strip()
    if not PHONE_RE.match(value):
        raise ValueError("Sahi phone number daalein (sirf ank, + aur - chalega)")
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
            "note": "Sthaniya number panchayat/admin jodti hai."}


@router.post("/directory/")
def add_directory_entry(data: DirectoryCreate, db: Session = Depends(get_db),
                        admin=Depends(require_roles(*ADMIN_ROLES))):
    entry = DirectoryEntry(**data.model_dump(), created_by=admin.id)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _directory_out(entry)


@router.delete("/directory/{entry_id}")
def delete_directory_entry(entry_id: int, db: Session = Depends(get_db),
                           _admin=Depends(require_roles(*ADMIN_ROLES))):
    entry = db.query(DirectoryEntry).filter(
        DirectoryEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry nahi mili")
    db.delete(entry)
    db.commit()
    return {"status": "success", "deleted_id": entry_id}


# ------------------------------------------------------------ fasal calendar
# Mahina -> (mausam, bovaai, katai, is mahine ke kaam/salah)
CROP_CALENDAR = {
    1: ("Rabi", ["Sarson (pachheti)", "Sabzi (tamatar, mirch nursery)"],
        ["Ganna katai jaari"],
        ["Gehu me dusri sinchai aur urea ki dusri khuraak (21-25 din par pehli ho chuki ho to).",
         "Pale se bachav: raat ko halki sinchai/dhuan, aalu-sarson dhakein.",
         "Sarson me maahu (aphid) dekhein, zyada ho to KVK se salah lein."]),
    2: ("Rabi", ["Zaid moong/urad ki taiyaari", "Kharbooza-tarjbooj (nadi kinare)"],
        ["Sarson katai shuru (pachheti)"],
        ["Gehu me baali aane par sinchai zaroor karein.",
         "Aalu khodai aur bhandaran ki taiyaari karein.",
         "Aam ke pedon me baur par keet-nigrah rakhein, dawai KVK salah se."]),
    3: ("Rabi/Zaid", ["Moong, urad, lobhiya (Zaid)", "Bhindi, lauki, karela"],
        ["Sarson, chana, masoor katai", "Aalu khodai"],
        ["Gehu pakne ke kareeb ho to sinchai band karein.",
         "Zaid dalhan ke liye beej upchaar karke bovaai karein.",
         "Kataai ke baad khali khet me hari khaad (dhaincha) ki yojana banayein."]),
    4: ("Zaid", ["Moong/urad (pachheti)", "Chara (jowar, makka)"],
        ["Gehu katai", "Chana/masoor katai"],
        ["Gehu katai ke baad bhoosa surakshit rakhein, aag se door.",
         "Garmi me pashuon ko chhaon aur saaf paani dein.",
         "Kharif ke liye beej aur khaad ki advance booking karein."]),
    5: ("Zaid", ["Dhaincha (hari khaad)", "Sabzi (bhindi, lauki)"],
        ["Moong katai shuru"],
        ["Khet ki gehri jutai karke dhoop lagayein (keet kam hote hain).",
         "Dhan ki nursery ke liye jagah aur beej taiyaar karein.",
         "Mitti parikshan karayein — khaad ki sahi matra pata chalegi."]),
    6: ("Kharif shuru", ["Dhan nursery", "Makka, jowar, bajra", "Arhar, moong"],
        ["Moong katai"],
        ["Mansoon aane par dhan nursery daalein (25-30 din ki paudh ropai ke liye).",
         "Barsaat se pehle naali/medh theek karein taaki paani na ruke.",
         "Beej upchaar zaroor karein (fungicide + jeevanu khaad)."]),
    7: ("Kharif", ["Dhan ropai", "Bajra, til, soyabean", "Sabzi"],
        [],
        ["Dhan ropai samay par karein, 2-3 paudh per jagah.",
         "Khaad ki pehli khuraak ropai ke samay dein.",
         "Khet me 2-5 cm paani banaye rakhein, zyada bharav na ho."]),
    8: ("Kharif", ["Sabzi (phool gobhi nursery)"],
        ["Makka katai shuru (ageti)"],
        ["Dhan me urea ki dusri khuraak kalle nikalne par dein.",
         "Keet-bimari ki niyamit nigrani karein, photo lekar KVK dikhayein.",
         "Ganna me bandhai (tying) karein taaki gire nahi."]),
    9: ("Kharif/Rabi taiyaari", ["Sarson nursery taiyaari", "Sabzi"],
        ["Makka, bajra, moong katai"],
        ["Dhan me baali aane par paani banaye rakhein.",
         "Rabi ke liye beej (gehu, sarson, chana) ka intzaam karein.",
         "Kataai ke baad fasal avashesh jalayein nahi, mitti me milayein."]),
    10: ("Rabi shuru", ["Sarson, chana, masoor, matar", "Aalu bovaai shuru"],
         ["Dhan katai", "Soyabean/til katai"],
         ["Sarson-chana ki bovaai October ke dusre pakhwade tak karein.",
          "Aalu ke liye pramanit beej aur khet ki taiyaari karein.",
          "Dhan katai ke baad gehu ke liye khet taiyaar karein."]),
    11: ("Rabi", ["Gehu bovaai (sabse sahi samay)", "Aalu, lahsun, pyaaz"],
         ["Dhan katai jaari", "Ganna katai shuru"],
         ["Gehu ki bovaai 15-25 November sabse upyukt hai.",
          "Gehu me pehli sinchai 21 din (CRI stage) par zaroor karein.",
          "Sarson me pehli sinchai phool aane se pehle dein."]),
    12: ("Rabi", ["Gehu (pachheti kismein)", "Sabzi"],
         ["Ganna katai"],
         ["Gehu me kharpatwar niyantran 30-35 din par karein.",
          "Pale ki chetaavni par halki sinchai karein.",
          "Pashuon ko thand se bachayein, hara chara aur mineral mixture dein."]),
}


def crop_calendar(month: int):
    season, sow, harvest, tasks = CROP_CALENDAR[month]
    return {"month": month, "season": season, "bovaai": sow,
            "katai": harvest, "kaam_salah": tasks}


@router.get("/village-info/crop-calendar")
def get_crop_calendar(month: int = Query(default=None, ge=1, le=12)):
    m = month or date.today().month
    return {"status": "success", **crop_calendar(m),
            "note": "Ye aam salah hai (Uttar Bharat/UP). Apne khet ke hisaab "
                    "se sthaniya KVK ya Kisan Call Centre 1800-180-1551 se "
                    "pushti karein."}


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
            "note": "Sauda karne se pehle cheez dekh kar, daam pakka karke "
                    "hi paisa dein. GramVerse sirf jankari ka madhyam hai."}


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
        raise HTTPException(status_code=404, detail="Post nahi mili")
    if post.user_id != user.id and user.role not in ADMIN_ROLES:
        raise HTTPException(status_code=403,
                            detail="Sirf post karne wala ye kar sakta hai")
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
