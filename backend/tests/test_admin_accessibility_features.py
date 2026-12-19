"""Admin panel, map markers, test cleanup, SMS plug-in, mandi setup."""
import os, sys
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_gramverse.db")
os.environ.pop("DATA_GOV_IN_API_KEY", None)
os.environ.pop("SMS_PROVIDER", None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from fastapi.testclient import TestClient
from app.config.database import SessionLocal
from app.main import app
from app.models.complaint import Complaint
from app.models.user import User
from app.services.cleanup_service import cleanup_test_complaints, is_test_complaint
from app.services.security import create_access_token, hash_password

client = TestClient(app)


def _user(email, role="citizen"):
    db = SessionLocal()
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = User(name="Test", email=email, password=hash_password("TestPass123"),
                 role=role, is_active=True, is_verified=True)
        db.add(u); db.commit(); db.refresh(u)
    elif u.role != role:
        u.role = role; db.commit()
    token = create_access_token(u)["access_token"]
    db.close()
    return {"Authorization": f"Bearer {token}"}


def test_admin_overview_role_checked_and_notice_flow():
    citizen = _user("adm-c@test.in")
    admin = _user("adm-a@test.in", "panchayat")
    assert client.get("/admin/overview").status_code == 401
    assert client.get("/admin/overview", headers=citizen).status_code == 403
    r = client.get("/admin/overview", headers=admin)
    assert r.status_code == 200
    assert r.json()["admin"]["role"] == "panchayat"
    assert "complaints_by_status" in r.json()["counts"]
    # Notice publish -> edit -> delete, citizen blocked throughout.
    payload = {"title": "Gram Sabha Sunday", "body": "Meeting at 10 AM",
               "category": "event"}
    assert client.post("/announcements/", headers=citizen,
                       json=payload).status_code == 403
    created = client.post("/announcements/", headers=admin, json=payload)
    assert created.status_code == 200
    nid = created.json()["id"]
    edited = client.patch(f"/announcements/{nid}", headers=admin,
                          json={**payload, "title": "Gram Sabha Monday"})
    assert edited.json()["title"] == "Gram Sabha Monday"
    assert client.patch(f"/announcements/{nid}", headers=citizen,
                        json=payload).status_code == 403
    assert client.delete(f"/announcements/{nid}",
                         headers=admin).status_code == 200


def test_directory_edit_admin_only():
    citizen = _user("adm-c@test.in")
    admin = _user("adm-a@test.in", "panchayat")
    payload = {"name": "Ration Shop", "category": "ration",
               "phone": "9412000001", "village": "Haldaur"}
    created = client.post("/directory/", headers=admin, json=payload)
    eid = created.json()["id"]
    assert client.patch(f"/directory/{eid}", headers=citizen,
                        json=payload).status_code == 403
    edited = client.patch(f"/directory/{eid}", headers=admin,
                          json={**payload, "phone": "9412000002"})
    assert edited.json()["phone"] == "9412000002"
    assert client.delete(f"/directory/{eid}", headers=admin).status_code == 200


def test_map_markers_only_real_coords_with_photo():
    citizen = _user("adm-c@test.in")
    photo = "data:image/png;base64,iVBORw0KGgo="
    with_coords = client.post("/complaints/", headers=citizen, json={
        "title": "Broken hand pump near chaupal",
        "description": "Handle is broken", "category": "water",
        "location": "Chaupal", "latitude": 29.37, "longitude": 78.13,
        "photo_data": photo}).json()
    without = client.post("/complaints/", headers=citizen, json={
        "title": "Drain blocked in lane", "description": "Water standing",
        "category": "water"}).json()
    markers = client.get("/complaints/map-markers").json()["markers"]
    ids = {m["id"] for m in markers}
    assert with_coords["id"] in ids and without["id"] not in ids
    marker = next(m for m in markers if m["id"] == with_coords["id"])
    assert marker["photo_data"] == photo
    assert marker["latitude"] == 29.37 and "support_count" in marker


def test_cleanup_removes_only_test_and_seeded():
    db = SessionLocal()
    real_user = db.query(User).filter(User.email == "adm-c@test.in").first()
    rows = [
        Complaint(title="[TEST] GramVerse E2E test complaint - please ignore",
                  description="x", category="water",
                  location="Test location (E2E)", user_id=real_user.id),
        Complaint(title="Hand pump not working in Ward 2",
                  description="Water supply is disrupted near the main hand pump.",
                  category="Water", location="Ward 2", user_id=None),
        # Same title as a seeded row but filed by a real user: must survive.
        Complaint(title="Hand pump not working in Ward 2",
                  description="Water supply is disrupted near the main hand pump.",
                  category="Water", location="Ward 2", user_id=real_user.id),
        Complaint(title="Real village problem", description="Genuine issue",
                  category="roads", location="Main road",
                  user_id=real_user.id),
    ]
    db.add_all(rows); db.commit()
    ids = [r.id for r in rows]
    assert is_test_complaint(rows[0]) and is_test_complaint(rows[1])
    assert not is_test_complaint(rows[2]) and not is_test_complaint(rows[3])
    result = cleanup_test_complaints(db)
    remaining = {c.id for c in db.query(Complaint).filter(
        Complaint.id.in_(ids)).all()}
    db.close()
    assert result["removed_count"] >= 2
    assert ids[0] not in remaining and ids[1] not in remaining
    assert ids[2] in remaining and ids[3] in remaining
    # Admin endpoint is role-checked.
    citizen = _user("adm-c@test.in")
    assert client.post("/admin/cleanup-test-complaints",
                       headers=citizen, json={}).status_code == 403


def test_sms_otp_plugin_not_live_without_provider():
    r = client.get("/auth/sms-otp/status").json()
    assert r["configured"] is False
    assert "paid SMS provider" in r["message"]
    citizen = _user("adm-c@test.in")
    resp = client.post("/auth/sms-otp/request", headers=citizen,
                       json={"phone": "9876543210"})
    assert resp.status_code == 503
    assert "not live" in resp.json()["message"]
    assert client.post("/auth/sms-otp/request",
                       json={"phone": "9876543210"}).status_code == 401


def test_mandi_not_configured_clear_setup_steps():
    r = client.get("/village-info/mandi").json()
    assert r["status"] == "not_configured" and r["configured"] is False
    assert r["prices"] == []
    assert any("DATA_GOV_IN_API_KEY" in s for s in r["setup_steps"])
