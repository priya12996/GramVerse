"""Remove only clearly test/seeded complaints — never real user data.

Priya asked (19 Dec 2026) for dummy data to be replaced with real data and
for test/E2E complaints to be cleaned. A complaint is removed only when it
is unmistakably a test record:

- its title carries an explicit test marker ([TEST], E2E, "test complaint",
  "please ignore"), or
- it exactly matches one of the three seeded sample complaints (title +
  description + location) AND has no user attached (seed rows had none).

A real complaint filed by a logged-in user is therefore never deleted,
even if its title happens to match a seeded one.
"""
import logging
import re

from sqlalchemy.orm import Session

from app.models.announcement import ComplaintSupport
from app.models.complaint import Complaint
from app.models.villager import ComplaintComment

logger = logging.getLogger("gramverse.cleanup")

_TEST_TITLE = re.compile(
    r"(\[test\]|\be2e\b|test complaint|please ignore|dummy complaint)",
    re.IGNORECASE,
)

# Exact rows created by the old demo seed (seed_service no longer adds them).
SEEDED_SAMPLE_COMPLAINTS = {
    ("Hand pump not working in Ward 2",
     "Water supply is disrupted near the main hand pump.", "Ward 2"),
    ("Streetlight damaged near school",
     "The streetlight outside the primary school is broken.", "School road"),
    ("Pothole on main village road",
     "Large pothole causing difficulty for two-wheelers.", "Main road"),
}


def is_test_complaint(complaint) -> bool:
    if _TEST_TITLE.search(complaint.title or ""):
        return True
    key = (complaint.title, complaint.description, complaint.location)
    return complaint.user_id is None and key in SEEDED_SAMPLE_COMPLAINTS


def cleanup_test_complaints(db: Session) -> dict:
    """Delete test/seeded complaints with their supports and comments."""
    rows = [c for c in db.query(Complaint).all() if is_test_complaint(c)]
    removed = [{"id": c.id, "title": c.title} for c in rows]
    for c in rows:
        db.query(ComplaintSupport).filter(
            ComplaintSupport.complaint_id == c.id).delete()
        db.query(ComplaintComment).filter(
            ComplaintComment.complaint_id == c.id).delete()
        db.delete(c)
    if rows:
        db.commit()
        logger.info("Removed %d test/seeded complaints: %s",
                    len(rows), [r["id"] for r in removed])
    return {"removed_count": len(removed), "removed": removed}
