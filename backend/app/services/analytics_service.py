from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.complaint import Complaint
from app.models.village import Village
from app.models.prediction import Prediction
from app.models.outage import Outage


def get_summary(db: Session):
    total_villages = db.query(Village).count()
    total_complaints = db.query(Complaint).count()

    complaints_by_status = dict(
        db.query(Complaint.status, func.count(Complaint.id))
        .group_by(Complaint.status)
        .all()
    )

    complaints_by_category = dict(
        db.query(Complaint.category, func.count(Complaint.id))
        .group_by(Complaint.category)
        .all()
    )

    total_predictions = db.query(Prediction).count()
    predictions_by_type = dict(
        db.query(Prediction.prediction_type, func.count(Prediction.id))
        .group_by(Prediction.prediction_type)
        .all()
    )

    # Real villager outage reports (last 24h, same window as the outage
    # board) instead of the legacy seeded outages table.
    from datetime import datetime, timedelta

    from app.models.villager2 import OutageReport

    active_outages = (
        db.query(OutageReport)
        .filter(OutageReport.status == "active",
                OutageReport.created_at >= datetime.utcnow() - timedelta(hours=24))
        .count()
    )

    return {
        "total_villages": total_villages,
        "total_complaints": total_complaints,
        "complaints_by_status": complaints_by_status,
        "complaints_by_category": complaints_by_category,
        "total_predictions": total_predictions,
        "predictions_by_type": predictions_by_type,
        "active_outages": active_outages,
    }

# ---------------------------------------------------------------------------
# Real risk overview (replaces the old hardcoded sample indicators).
#
# Every number below is computed from live database rows only:
#   * open complaints (pending / in_progress), grouped by category,
#     weighted by their stored severity (1-10) or priority when present;
#   * active villager outage reports from the last 24 hours
#     (bijli -> electricity, paani -> water), matching the outage board.
# Score per category = min(100, open_complaints * 12
#                                + severity_points (sum, capped 30)
#                                + active_outage_reports * 20)
# It is an index of reported problems, not a sensor measurement; the API
# returns the exact counts behind each score so the UI can show its basis.
# ---------------------------------------------------------------------------
from datetime import datetime, timedelta

from app.models.villager2 import OutageReport

_RISK_CATEGORIES = [
    # key, label, icon, complaint-category keywords, outage_type
    ("water", "Water", "💧", ("water", "paani", "jal"), "paani"),
    ("roads", "Roads", "🛣️", ("road", "sadak"), None),
    ("electricity", "Electricity", "⚡",
     ("electric", "bijli", "streetlight", "power"), "bijli"),
    ("agriculture", "Agriculture", "🌾",
     ("crop", "agriculture", "fasal", "farm"), None),
]
_PRIORITY_POINTS = {"HIGH": 8, "MEDIUM": 4, "LOW": 1}


def _level(score):
    if score >= 60:
        return "High"
    if score >= 30:
        return "Medium"
    return "Low"


def get_risk_overview(db: Session):
    open_complaints = (
        db.query(Complaint)
        .filter(Complaint.status.in_(["pending", "in_progress"]))
        .all()
    )
    since = datetime.utcnow() - timedelta(hours=24)
    active_reports = (
        db.query(OutageReport)
        .filter(OutageReport.status == "active",
                OutageReport.created_at >= since)
        .all()
    )

    risks = []
    for key, label, icon, keywords, outage_type in _RISK_CATEGORIES:
        matched = [c for c in open_complaints
                   if any(k in (c.category or "").lower() for k in keywords)]
        reports = [r for r in active_reports
                   if outage_type and r.outage_type == outage_type]
        severity_points = 0
        for c in matched:
            if c.severity:
                severity_points += min(int(c.severity), 10)
            elif c.priority:
                severity_points += _PRIORITY_POINTS.get(
                    str(c.priority).upper(), 0)
        severity_points = min(severity_points, 30)
        score = min(100, len(matched) * 12 + severity_points
                    + len(reports) * 20)
        locations = sorted({c.location for c in matched if c.location})
        risks.append({
            "key": key,
            "label": label,
            "icon": icon,
            "score": score,
            "level": _level(score),
            "open_complaints": len(matched),
            "active_outage_reports": len(reports),
            "locations": locations[:3],
        })

    total_complaints = db.query(Complaint).count()
    resolved = db.query(Complaint).filter(
        Complaint.status == "resolved").count()
    resolution_rate = (round(resolved * 100 / total_complaints)
                       if total_complaints else None)

    by_key = {r["key"]: r["score"] for r in risks}
    overall_risk = round(sum(by_key.values()) / len(by_key)) if by_key else 0
    health_score = max(0, 100 - overall_risk)
    if health_score >= 75:
        health_label = "Healthy"
    elif health_score >= 50:
        health_label = "Needs attention"
    else:
        health_label = "Critical"

    return {
        "source": "live database",
        "method": ("Computed from open complaints (with severity/priority) "
                   "and active outage reports from the last 24 hours."),
        "risks": risks,
        "health": {
            "score": health_score,
            "label": health_label,
            "components": [
                {"label": "Water & Services",
                 "score": 100 - by_key.get("water", 0)},
                {"label": "Infrastructure",
                 "score": 100 - round((by_key.get("roads", 0)
                                       + by_key.get("electricity", 0)) / 2)},
                {"label": "Agriculture",
                 "score": 100 - by_key.get("agriculture", 0)},
                {"label": "Complaint Resolution",
                 "score": resolution_rate},
            ],
            "total_complaints": total_complaints,
            "resolved_complaints": resolved,
            "open_complaints": len(open_complaints),
            "active_outage_reports": len(active_reports),
        },
    }
