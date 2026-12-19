"""Risk overview: sample indicators ki jagah live DB se computed score."""
import os, sys
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_gramverse.db")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from fastapi.testclient import TestClient
from app.config.database import SessionLocal
from app.main import app
from app.models.complaint import Complaint
from app.models.villager2 import OutageReport

client = TestClient(app)


def test_risk_overview_computed_from_live_rows():
    db = SessionLocal()
    marker = "RiskOverviewTest"
    db.query(Complaint).filter(Complaint.location == marker).delete()
    db.query(OutageReport).filter(OutageReport.village == marker).delete()
    db.add_all([
        Complaint(title="t", description="d", category="Water",
                  status="pending", location=marker, severity=10),
        Complaint(title="t", description="d", category="Water",
                  status="resolved", location=marker, severity=10),
        Complaint(title="t", description="d", category="Roads",
                  status="in_progress", location=marker, priority="HIGH"),
        OutageReport(outage_type="paani", village=marker, status="active",
                     user_id=1),
    ])
    db.commit(); db.close()

    data = client.get("/analytics/risk-overview").json()
    assert data["source"] == "live database"
    risks = {r["key"]: r for r in data["risks"]}
    # 1 open water complaint (12) + severity 10 + 1 paani report (20) = 42;
    # resolved complaint count nahi hona chahiye. Dusre tests ke purane
    # rows bhi DB me ho sakte hain, isliye >= check.
    assert risks["water"]["score"] >= 42
    assert risks["water"]["active_outage_reports"] >= 1
    assert marker in risks["water"]["locations"]
    assert risks["roads"]["open_complaints"] >= 1
    assert risks["roads"]["score"] >= 20  # 12 + HIGH 8
    health = data["health"]
    assert 0 <= health["score"] <= 100
    labels = {c["label"] for c in health["components"]}
    assert "Complaint Resolution" in labels
    # Summary ka active_outages bhi real reports se aata hai.
    summary = client.get("/analytics/summary").json()
    assert summary["active_outages"] >= 1

    db = SessionLocal()
    db.query(Complaint).filter(Complaint.location == marker).delete()
    db.query(OutageReport).filter(OutageReport.village == marker).delete()
    db.commit(); db.close()
