"""Idempotent demo seed: one sample village + infra/complaints/outages/
community content + demo user, only when the villages table is empty.
All records are clearly sample/demo data."""
from sqlalchemy.orm import Session

from app.models.community import CommunityPost, CommunityTask
from app.models.complaint import Complaint
from app.models.infrastructure import Infrastructure
from app.models.outage import Outage
from app.models.user import User
from app.models.village import Village
from app.services.auth_service import DEMO_EMAIL, DEMO_PASSWORD
from app.services.security import hash_password


def seed_demo_data(db: Session) -> bool:
    if db.query(Village).count() > 0:
        # Still make sure the demo user exists for recruiter login.
        if not db.query(User).filter(User.email == DEMO_EMAIL).first():
            db.add(User(name="Demo Villager", email=DEMO_EMAIL,
                        password=hash_password(DEMO_PASSWORD), role="citizen",
                        is_active=True, is_verified=True))
            db.commit()
        return False

    village = Village(
        name="Demo Village (Sample)", district="Bijnor", state="Uttar Pradesh",
        latitude=29.372, longitude=78.135, population=4200, area=6.5,
    )
    db.add(village)
    db.flush()

    db.add(User(name="Demo Villager", email=DEMO_EMAIL,
                password=hash_password(DEMO_PASSWORD), role="citizen",
                is_active=True, is_verified=True))

    infra = [
        ("school", "Government Primary School (Sample)", 29.373, 78.136, "operational", 12),
        ("hospital", "Primary Health Centre (Sample)", 29.371, 78.133, "operational", 20),
        ("water", "Main Hand Pump, Ward 2 (Sample)", 29.374, 78.138, "needs_repair", 65),
        ("electricity", "Village Transformer (Sample)", 29.370, 78.131, "operational", 35),
        ("panchayat", "Panchayat Bhawan (Sample)", 29.372, 78.135, "operational", 8),
        ("agriculture", "Community Farm Plot (Sample)", 29.376, 78.140, "operational", 25),
    ]
    for type_, name, lat, lng, status, risk in infra:
        db.add(Infrastructure(village_id=village.id, type=type_, name=name,
                              latitude=lat, longitude=lng, status=status,
                              risk_score=risk, description="Seeded demo record"))

    complaints = [
        ("Hand pump not working in Ward 2", "Water supply is disrupted near the main hand pump.", "Water", "Ward 2", "pending"),
        ("Streetlight damaged near school", "The streetlight outside the primary school is broken.", "Electricity", "School road", "in_progress"),
        ("Pothole on main village road", "Large pothole causing difficulty for two-wheelers.", "Roads", "Main road", "pending"),
    ]
    for title, desc, cat, loc, status in complaints:
        db.add(Complaint(title=title, description=desc, category=cat,
                         location=loc, status=status))

    db.add(Outage(area="Ward 3 (Sample)", description="Transformer tripping reported in the evening.",
                  status="reported"))

    posts = [
        ("Community health camp", "A general check-up camp is planned at the Panchayat Bhawan. Bring your health records if available. (Sample announcement)", "Health", "Panchayat"),
        ("Farmer advisory meeting", "Join the local agriculture officer for seasonal crop-care advice and soil-health questions. (Sample announcement)", "Agriculture", "Panchayat"),
        ("Village cleanliness drive", "Residents are invited to help clean shared spaces and report waste points. (Sample announcement)", "Community", "Panchayat"),
    ]
    for title, body, cat, author in posts:
        db.add(CommunityPost(title=title, body=body, category=cat, author_name=author))

    tasks = [
        ("Check the hand pump near Ward 2", "Water", "High", False),
        ("Share the vaccination camp schedule", "Health", "Medium", False),
        ("Report the damaged streetlight", "Electricity", "Low", True),
    ]
    for title, cat, prio, done in tasks:
        db.add(CommunityTask(title=title, category=cat, priority=prio, done=done))

    db.commit()
    return True
