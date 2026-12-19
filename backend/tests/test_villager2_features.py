"""Naye villager features (batch 2): outage board, khoya-paya, blood donor."""
import os, sys
from datetime import datetime, timedelta
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_gramverse.db")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from fastapi.testclient import TestClient
from app.config.database import SessionLocal
from app.main import app
from app.models.user import User
from app.models.villager2 import OutageReport
from app.services.security import create_access_token, hash_password

client = TestClient(app)


def _user(email, role="citizen"):
    db = SessionLocal()
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(name="Test", email=email, password=hash_password("TestPass123"),
                 role=role, is_active=True, is_verified=True)
        db.add(u); db.commit(); db.refresh(u)
    token = create_access_token(u)["access_token"]
    db.close()
    return {"Authorization": f"Bearer {token}"}


def test_outage_report_resolve_owner_or_panchayat_and_expired():
    reporter = _user("out-r@test.in")
    other = _user("out-o@test.in")
    panchayat = _user("out-p@test.in", "panchayat")
    payload = {"outage_type": "bijli", "village": "Haldaur",
               "area": "Shakti Chowk", "note": "Subah se bijli nahi hai"}
    assert client.post("/outage/", json=payload).status_code == 401
    created = client.post("/outage/", headers=reporter, json=payload)
    assert created.status_code == 200
    rid = created.json()["id"]
    assert created.json()["mine"] is True
    assert created.json()["expired"] is False

    # Dusri report (paani) taaki area-wise count check ho.
    client.post("/outage/", headers=other, json={
        "outage_type": "paani", "village": "Haldaur", "area": "Shakti Chowk"})

    # 24h se purani report seedha DB me — expired list me jani chahiye,
    # recent reports/count me nahi.
    db = SessionLocal()
    old = OutageReport(outage_type="bijli", village="Haldaur",
                       area="Purana Mohalla", status="active",
                       user_id=1, author_name="Test",
                       created_at=datetime.utcnow() - timedelta(hours=30))
    db.add(old); db.commit(); db.refresh(old); old_id = old.id
    db.close()

    listed = client.get("/outage/?village=Haldaur").json()
    ids = [r["id"] for r in listed["reports"]]
    assert rid in ids and old_id not in ids
    assert any(r["id"] == old_id and r["expired"] is True
               for r in listed["expired"])
    area = [a for a in listed["summary"]["by_area"]
            if a["area"] == "Shakti Chowk"]
    assert area and area[0]["count"] >= 2
    assert area[0]["bijli"] >= 1 and area[0]["paani"] >= 1
    assert listed["summary"]["active_recent"] >= 2

    # Galat type 422.
    assert client.post("/outage/", headers=reporter, json={
        **payload, "outage_type": "gas"}).status_code == 422

    # Dusra citizen resolve nahi kar sakta, panchayat kar sakta hai.
    assert client.patch(f"/outage/{rid}/resolve",
                        headers=other).status_code == 403
    resolved = client.patch(f"/outage/{rid}/resolve", headers=panchayat)
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "resolved"
    assert resolved.json()["resolved_at"]
    listed = client.get("/outage/?village=Haldaur").json()
    assert rid not in [r["id"] for r in listed["reports"]]

    # Report karne wala khud bhi resolve/delete kar sakta hai.
    mine = client.post("/outage/", headers=reporter, json=payload).json()
    assert client.patch(f"/outage/{mine['id']}/resolve",
                        headers=reporter).json()["status"] == "resolved"
    assert client.delete(f"/outage/{mine['id']}",
                         headers=other).status_code == 403
    assert client.delete(f"/outage/{mine['id']}",
                         headers=reporter).status_code == 200
    assert client.patch("/outage/999999/resolve",
                        headers=reporter).status_code == 404


def test_lost_found_owner_only_close_delete():
    owner, other = _user("lf-own@test.in"), _user("lf-oth@test.in")
    payload = {"post_type": "khoya", "category": "pashu",
               "title": "Kaali bhains kho gayi",
               "description": "Gale me ghanti hai, ek seeng toota hai",
               "village": "Haldaur", "phone": "9876543210"}
    assert client.post("/lost-found/", json=payload).status_code == 401
    created = client.post("/lost-found/", headers=owner, json=payload)
    assert created.status_code == 200
    pid = created.json()["id"]

    listed = client.get("/lost-found/?post_type=khoya&category=pashu").json()
    assert any(p["id"] == pid and p["phone"] == "9876543210"
               for p in listed["posts"])
    # Login token ke saath mine flag.
    listed_mine = client.get("/lost-found/", headers=owner).json()["posts"]
    assert any(p["id"] == pid and p["mine"] is True for p in listed_mine)

    # Dusre ko close/delete par 403 (panchayat ko bhi — sirf post wala).
    panchayat = _user("lf-pan@test.in", "panchayat")
    assert client.patch(f"/lost-found/{pid}/close",
                        headers=other).status_code == 403
    assert client.patch(f"/lost-found/{pid}/close",
                        headers=panchayat).status_code == 403
    assert client.delete(f"/lost-found/{pid}",
                         headers=other).status_code == 403

    closed = client.patch(f"/lost-found/{pid}/close", headers=owner)
    assert closed.json()["status"] == "closed"
    listed = client.get("/lost-found/").json()["posts"]
    assert not any(p["id"] == pid for p in listed)  # band post nahi dikhta
    listed_all = client.get(
        "/lost-found/?include_closed=true").json()["posts"]
    assert any(p["id"] == pid for p in listed_all)

    assert client.delete(f"/lost-found/{pid}",
                         headers=owner).status_code == 200
    bad = client.post("/lost-found/", headers=owner,
                      json={**payload, "phone": "xyz"})
    assert bad.status_code == 422
    bad_cat = client.post("/lost-found/", headers=owner,
                          json={**payload, "category": "car"})
    assert bad_cat.status_code == 422


def test_blood_donor_consent_required_filter_and_opt_out():
    donor, other = _user("bd-don@test.in"), _user("bd-oth@test.in")
    payload = {"name": "Test Donor", "blood_group": "O+",
               "village": "Haldaur", "phone": "9876501234", "consent": True}
    assert client.post("/blood-donors/", json=payload).status_code == 401
    # Consent bina / consent=false par register nahi.
    no_consent = {k: v for k, v in payload.items() if k != "consent"}
    assert client.post("/blood-donors/", headers=donor,
                       json=no_consent).status_code == 422
    assert client.post("/blood-donors/", headers=donor,
                       json={**payload, "consent": False}).status_code == 422
    # Galat blood group 422.
    assert client.post("/blood-donors/", headers=donor,
                       json={**payload, "blood_group": "X+"}).status_code == 422

    created = client.post("/blood-donors/", headers=donor, json=payload)
    assert created.status_code == 200
    did = created.json()["id"]
    assert created.json()["blood_group"] == "O+"
    assert created.json()["available"] is True

    # Blood group filter (chhote akshar me bhi chalega).
    listed = client.get("/blood-donors/?blood_group=o%2B").json()["donors"]
    assert any(d["id"] == did for d in listed)
    listed_b = client.get("/blood-donors/?blood_group=B%2B").json()["donors"]
    assert not any(d["id"] == did for d in listed_b)

    # Dobara register = update, dusra record nahi banta.
    updated = client.post("/blood-donors/", headers=donor,
                          json={**payload, "blood_group": "o-",
                                "phone": "9876509999"})
    assert updated.json()["id"] == did
    assert updated.json()["blood_group"] == "O-"
    assert updated.json()["phone"] == "9876509999"

    # Availability sirf donor khud badle.
    assert client.patch(f"/blood-donors/{did}/availability", headers=other,
                        json={"available": False}).status_code == 403
    off = client.patch(f"/blood-donors/{did}/availability", headers=donor,
                       json={"available": False})
    assert off.json()["available"] is False
    avail = client.get(
        "/blood-donors/?blood_group=O-&available_only=true").json()["donors"]
    assert not any(d["id"] == did for d in avail)

    # Opt-out: dusra delete nahi kar sakta, donor khud kar sakta hai.
    assert client.delete(f"/blood-donors/{did}",
                         headers=other).status_code == 403
    assert client.delete(f"/blood-donors/{did}",
                         headers=donor).status_code == 200
    listed = client.get("/blood-donors/").json()["donors"]
    assert not any(d["id"] == did for d in listed)
