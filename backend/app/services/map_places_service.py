"""Real nearby places from OpenStreetMap for the GramVerse village map.

Fetches the OSM API map extract for a bounding box around a registered
village, keeps only features that map to GramVerse categories (schools,
hospitals, panchayat/government, water, electricity, agriculture,
settlements, named roads) and caches the result in memory for 24 hours.
No sample/invented places are ever returned: a category with no OSM
data simply comes back empty.
"""

import math
import time
import urllib.request
import xml.etree.ElementTree as ET

OSM_MAP_URL = "https://api.openstreetmap.org/api/0.6/map"
USER_AGENT = "GramVerse/1.2 (student village project; contact via GitHub priya12996)"
CACHE_TTL_SECONDS = 24 * 60 * 60
MAX_PLACES = 150

_cache: dict = {}


def categorize(tags: dict):
    amenity = tags.get("amenity", "")
    if amenity in ("school", "college", "university", "kindergarten"):
        return "school"
    if amenity in ("hospital", "clinic", "doctors", "pharmacy", "dentist"):
        return "hospital"
    if amenity in ("townhall", "police", "post_office", "bank", "courthouse") or (
        tags.get("office") == "government"
    ):
        return "panchayat"
    if amenity in ("drinking_water", "water_point") or tags.get("man_made") in (
        "water_tower",
        "water_works",
        "reservoir_covered",
        "water_well",
    ):
        return "water"
    if tags.get("power") in ("substation", "generator", "plant", "transformer"):
        return "electricity"
    if tags.get("landuse") in ("farmland", "orchard", "meadow"):
        return "agriculture"
    if tags.get("place") in (
        "village",
        "town",
        "hamlet",
        "suburb",
        "neighbourhood",
        "isolated_dwelling",
    ):
        return "house"
    if tags.get("highway") in ("trunk", "primary", "secondary", "tertiary") and tags.get("name"):
        return "road"
    return None


def _distance_km(lat1, lng1, lat2, lng2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def parse_osm_xml(xml_bytes: bytes, center_lat: float, center_lng: float, radius_km: float):
    root = ET.fromstring(xml_bytes)
    node_coords = {}
    places = []
    seen = set()

    def add(category, name, lat, lng, tags):
        if lat is None or lng is None:
            return
        dist = _distance_km(center_lat, center_lng, lat, lng)
        if dist > radius_km:
            return
        # Roads repeat as many segments; keep one marker per road name.
        if category == "road":
            key = (category, name)
        else:
            key = (category, name, round(lat, 4), round(lng, 4))
        if key in seen:
            return
        seen.add(key)
        places.append(
            {
                "category": category,
                "name": name,
                "latitude": round(lat, 6),
                "longitude": round(lng, 6),
                "distance_km": round(dist, 2),
                "osm_type": tags.get("amenity")
                or tags.get("place")
                or tags.get("highway")
                or tags.get("power")
                or tags.get("landuse")
                or tags.get("man_made")
                or tags.get("office"),
                "source": "OpenStreetMap",
            }
        )

    for node in root.iter("node"):
        lat, lng = float(node.get("lat")), float(node.get("lon"))
        node_coords[node.get("id")] = (lat, lng)
        tags = {t.get("k"): t.get("v") for t in node.findall("tag")}
        category = categorize(tags)
        if category:
            add(category, tags.get("name") or tags.get("name:en"), lat, lng, tags)

    for way in root.iter("way"):
        tags = {t.get("k"): t.get("v") for t in way.findall("tag")}
        category = categorize(tags)
        if not category:
            continue
        coords = [
            node_coords[nd.get("ref")]
            for nd in way.findall("nd")
            if nd.get("ref") in node_coords
        ]
        if not coords:
            continue
        lat = sum(c[0] for c in coords) / len(coords)
        lng = sum(c[1] for c in coords) / len(coords)
        add(category, tags.get("name") or tags.get("name:en"), lat, lng, tags)

    places.sort(key=lambda p: p["distance_km"])
    return places[:MAX_PLACES]


def fetch_places(lat: float, lng: float, radius_km: float = 5.0):
    radius_km = max(1.0, min(radius_km, 8.0))
    cache_key = (round(lat, 3), round(lng, 3), radius_km)
    cached = _cache.get(cache_key)
    if cached and time.time() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    dlat = radius_km / 111.0
    dlng = radius_km / (111.0 * max(math.cos(math.radians(lat)), 0.2))
    bbox = f"{lng - dlng:.5f},{lat - dlat:.5f},{lng + dlng:.5f},{lat + dlat:.5f}"
    request = urllib.request.Request(
        f"{OSM_MAP_URL}?bbox={bbox}", headers={"User-Agent": USER_AGENT}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        xml_bytes = response.read()

    places = parse_osm_xml(xml_bytes, lat, lng, radius_km)
    _cache[cache_key] = (time.time(), places)
    return places
