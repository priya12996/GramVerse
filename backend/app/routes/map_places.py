from fastapi import APIRouter, HTTPException, Query

from app.services.map_places_service import fetch_places

router = APIRouter(prefix="/map", tags=["Map"])


@router.get("/places")
def nearby_places(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(5.0, ge=1.0, le=8.0),
):
    """Real places near a village, from OpenStreetMap (cached 24h)."""
    try:
        places = fetch_places(lat, lng, radius_km)
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Real data from OpenStreetMap is not available right now. Please try again in a little while.",
        )
    counts = {}
    for place in places:
        counts[place["category"]] = counts.get(place["category"], 0) + 1
    return {
        "source": "OpenStreetMap",
        "center": {"latitude": lat, "longitude": lng},
        "radius_km": radius_km,
        "total": len(places),
        "counts": counts,
        "places": places,
    }
