"""Real-user features: JWT protection, complaint location/status, reset."""
import os
import sys

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_gramverse.db")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi.testclient import TestClient  # noqa: E402

from app.config.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.security import create_access_token, hash_password  # noqa: E402

client = TestClient(app)


def _make_user(email, role="citizen"):
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(name="Test", email=email, password=hash_password("TestPass123"),
                    role=role, is_active=True, is_verified=True)
        db.add(user); db.commit(); db.refresh(user)
    token = create_access_token(user)["access_token"]
    db.close()
    return {"Authorization": f"Bearer {token}"}


def test_write_routes_require_login():
    assert client.delete("/villages/1").status_code == 401
    assert client.post("/community/posts", json={"title": "x", "body": "y"}).status_code == 401
    assert client.get("/complaints/mine").status_code == 401


def test_citizen_cannot_delete_village_or_set_status():
    headers = _make_user("citizen@test.in")
    assert client.delete("/villages/1", headers=headers).status_code == 403
    r = client.post("/complaints/", headers=headers, json={
        "title": "Hand pump kharab", "description": "Paani nahi aa raha",
        "category": "water", "location": "Shakti Chowk",
        "latitude": 29.372, "longitude": 78.135, "user_id": 9999})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["latitude"] == 29.372 and body["user_id"] != 9999
    cid = body["id"]
    assert client.patch(f"/complaints/{cid}/status", headers=headers,
                        json={"status": "resolved"}).status_code == 403
    mine = client.get("/complaints/mine", headers=headers).json()
    assert any(c["id"] == cid for c in mine)


def test_admin_updates_status_with_note():
    citizen = _make_user("citizen2@test.in")
    admin = _make_user("admin@test.in", role="admin")
    cid = client.post("/complaints/", headers=citizen, json={
        "title": "Sadak tooti", "description": "Gaddha hai", "category": "road"}).json()["id"]
    r = client.patch(f"/complaints/{cid}/status", headers=admin,
                     json={"status": "in_progress", "status_note": "Team bhej di"})
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"
    assert r.json()["status_note"] == "Team bhej di"


def test_password_reset_flow_demo():
    _make_user("reset@test.in")
    r = client.post("/auth/forgot-password", json={"email": "reset@test.in"})
    assert r.status_code == 200
    otp = r.json().get("demo_otp")
    if otp:  # demo mode in tests
        r2 = client.post("/auth/reset-password", json={
            "email": "reset@test.in", "otp": otp, "new_password": "NewPass123"})
        assert r2.json()["status"] == "success"
        r3 = client.post("/auth/login", json={
            "email": "reset@test.in", "password": "NewPass123"})
        assert r3.json()["status"] == "success"
