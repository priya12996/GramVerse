"""Naye features: photo, support toggle, announcements, profile edit."""
import os, sys
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_new_features.db")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from fastapi.testclient import TestClient
from app.config.database import SessionLocal
from app.main import app
from app.models.user import User
from app.services.security import create_access_token, hash_password

client = TestClient(app)
PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg=="

def _user(email, role="citizen"):
    db = SessionLocal()
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(name="Test", email=email, password=hash_password("TestPass123"),
                 role=role, is_active=True, is_verified=True)
        db.add(u); db.commit(); db.refresh(u)
    token = create_access_token(u)["access_token"]; db.close()
    return {"Authorization": f"Bearer {token}"}

def test_complaint_photo_accepted_and_bad_photo_rejected():
    h = _user("photo@test.in")
    r = client.post("/complaints/", headers=h, json={
        "title": "Kuan toota", "description": "Photo ke saath", "category": "water",
        "photo_data": PHOTO})
    assert r.status_code == 200 and r.json()["photo_data"] == PHOTO
    bad = client.post("/complaints/", headers=h, json={
        "title": "Kuan toota", "description": "Galat photo", "category": "water",
        "photo_data": "data:text/html;base64,PHNjcmlwdD4="})
    assert bad.status_code == 422

def test_support_toggle_once_per_user():
    h1, h2 = _user("sup1@test.in"), _user("sup2@test.in")
    cid = client.post("/complaints/", headers=h1, json={
        "title": "Sadak kharab", "description": "Support test", "category": "road"}).json()["id"]
    assert client.post(f"/complaints/{cid}/support").status_code == 401
    r = client.post(f"/complaints/{cid}/support", headers=h2).json()
    assert r["support_count"] == 1 and r["supported_by_me"] is True
    r = client.post(f"/complaints/{cid}/support", headers=h2).json()
    assert r["support_count"] == 0 and r["supported_by_me"] is False
    rows = client.get("/complaints/", headers=h2).json()
    assert any(c["id"] == cid and c["support_count"] == 0 for c in rows)

def test_announcements_admin_only_write_public_read():
    citizen, admin = _user("ann-c@test.in"), _user("ann-a@test.in", role="panchayat")
    payload = {"title": "Gram Sabha kal", "body": "Subah 10 baje panchayat bhawan",
               "category": "notice"}
    assert client.post("/announcements/", headers=citizen, json=payload).status_code == 403
    r = client.post("/announcements/", headers=admin, json=payload)
    assert r.status_code == 200 and r.json()["author_name"] == "Test"
    listed = client.get("/announcements/").json()
    assert any(a["title"] == "Gram Sabha kal" for a in listed)
    assert client.delete(f"/announcements/{r.json()['id']}",
                         headers=admin).status_code == 200

def test_profile_edit_own_only_fields():
    h = _user("prof@test.in")
    assert client.get("/auth/me").status_code == 401
    r = client.patch("/auth/me", headers=h, json={
        "name": "Priya Test", "phone": "+91 9876543210", "village": "Haldaur"})
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "Priya Test" and body["village"] == "Haldaur"
    assert client.get("/auth/me", headers=h).json()["phone"] == "+91 9876543210"

def test_weather_alert_rules():
    from app.routes.village_info import build_weather_alerts
    daily = {"time": ["2026-12-20", "2026-12-21"],
             "precipitation_sum": [25.0, 0.0],
             "precipitation_probability_max": [90, 10],
             "temperature_2m_max": [22.0, 41.0],
             "temperature_2m_min": [3.0, 20.0],
             "wind_speed_10m_max": [10.0, 55.0]}
    alerts = " ".join(build_weather_alerts(daily))
    assert "heavy rain" in alerts and "extreme heat" in alerts
    assert "severe cold" in alerts and "strong wind" in alerts

def test_schemes_and_mandi_honest_state():
    r = client.get("/village-info/schemes").json()
    assert any("PM-KISAN" in s["name"] and s["url"].startswith("https://")
               for s in r["schemes"])
    m = client.get("/village-info/mandi").json()
    assert m["status"] in ("not_configured", "success", "error")
    if m["status"] == "not_configured":
        assert m["prices"] == []
