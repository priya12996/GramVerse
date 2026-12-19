"""Naye villager features: directory, fasal calendar, marketplace, comments."""
import os, sys
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_gramverse.db")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from fastapi.testclient import TestClient
from app.config.database import SessionLocal
from app.main import app
from app.models.user import User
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


def test_directory_helplines_real_and_local_admin_only():
    r = client.get("/directory/").json()
    phones = {h["phone"] for h in r["helplines"]}
    assert {"112", "108", "181", "1930", "1800-180-1551"} <= phones
    citizen, admin = _user("dir-c@test.in"), _user("dir-a@test.in", "panchayat")
    payload = {"name": "PHC Haldaur", "category": "hospital",
               "phone": "9412000000", "village": "Haldaur"}
    assert client.post("/directory/", headers=citizen,
                       json=payload).status_code == 403
    created = client.post("/directory/", headers=admin, json=payload)
    assert created.status_code == 200
    listed = client.get("/directory/").json()["local"]
    assert any(e["name"] == "PHC Haldaur" for e in listed)
    bad = client.post("/directory/", headers=admin,
                      json={**payload, "phone": "abc"})
    assert bad.status_code == 422
    assert client.delete(f"/directory/{created.json()['id']}",
                         headers=admin).status_code == 200


def test_crop_calendar_every_month():
    for m in range(1, 13):
        r = client.get(f"/village-info/crop-calendar?month={m}").json()
        assert r["month"] == m and r["season"] and r["kaam_salah"]
    nov = client.get("/village-info/crop-calendar?month=11").json()
    assert any("Wheat" in b for b in nov["bovaai"])
    assert client.get("/village-info/crop-calendar?month=13").status_code == 422


def test_marketplace_post_owner_only_sold_delete():
    seller, other = _user("mkt-s@test.in"), _user("mkt-o@test.in")
    payload = {"post_type": "sell", "title": "Gehu 20 quintal",
               "category": "fasal", "price": 2275, "unit": "quintal",
               "village": "Haldaur", "phone": "9876543210"}
    assert client.post("/marketplace/", json=payload).status_code == 401
    created = client.post("/marketplace/", headers=seller, json=payload)
    assert created.status_code == 200
    pid = created.json()["id"]
    listed = client.get("/marketplace/?category=fasal").json()["posts"]
    assert any(p["id"] == pid and p["price"] == 2275 for p in listed)
    assert client.patch(f"/marketplace/{pid}/sold",
                        headers=other).status_code == 403
    sold = client.patch(f"/marketplace/{pid}/sold", headers=seller)
    assert sold.json()["status"] == "sold"
    listed = client.get("/marketplace/").json()["posts"]
    assert not any(p["id"] == pid for p in listed)  # sold nahi dikhta
    assert client.delete(f"/marketplace/{pid}",
                         headers=other).status_code == 403
    assert client.delete(f"/marketplace/{pid}",
                         headers=seller).status_code == 200
    bad = client.post("/marketplace/", headers=seller,
                      json={**payload, "phone": "xyz"})
    assert bad.status_code == 422


def test_complaint_comment_thread_official_flag():
    citizen = _user("cmt-c@test.in")
    official = _user("cmt-a@test.in", role="panchayat")
    cid = client.post("/complaints/", headers=citizen, json={
        "title": "Naali band", "description": "Paani bhara hai",
        "category": "water"}).json()["id"]
    assert client.post(f"/complaints/{cid}/comments",
                       json={"body": "hi"}).status_code == 401
    r1 = client.post(f"/complaints/{cid}/comments", headers=citizen,
                     json={"body": "3 din se paani bhara hai"})
    assert r1.status_code == 200 and r1.json()["is_official"] is False
    r2 = client.post(f"/complaints/{cid}/comments", headers=official,
                     json={"body": "Kal safai team aayegi"})
    assert r2.json()["is_official"] is True
    rows = client.get(f"/complaints/{cid}/comments").json()["comments"]
    assert [c["body"] for c in rows][-2:] == [
        "3 din se paani bhara hai", "Kal safai team aayegi"]
    assert client.get("/complaints/999999/comments").status_code == 404
