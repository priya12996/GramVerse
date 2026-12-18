from app.services.map_places_service import categorize, parse_osm_xml

SAMPLE_XML = b"""<?xml version="1.0" encoding="UTF-8"?>
<osm version="0.6">
  <node id="1" lat="29.374" lon="78.136">
    <tag k="amenity" v="school"/><tag k="name" v="Government Inter College"/>
  </node>
  <node id="2" lat="29.380" lon="78.140">
    <tag k="amenity" v="hospital"/><tag k="name" v="Kundan Hospital"/>
  </node>
  <node id="3" lat="28.614" lon="77.209">
    <tag k="amenity" v="school"/><tag k="name" v="Far Away Delhi School"/>
  </node>
  <node id="4" lat="29.371" lon="78.134"/>
  <node id="5" lat="29.373" lon="78.137"/>
  <way id="10">
    <nd ref="4"/><nd ref="5"/>
    <tag k="highway" v="secondary"/><tag k="name" v="Bukhara Road"/>
  </way>
</osm>"""


def test_categorize():
    assert categorize({"amenity": "school"}) == "school"
    assert categorize({"office": "government"}) == "panchayat"
    assert categorize({"highway": "primary", "name": "NH 34"}) == "road"
    assert categorize({"highway": "residential"}) is None
    assert categorize({"amenity": "cafe"}) is None


def test_parse_only_real_nearby_places():
    places = parse_osm_xml(SAMPLE_XML, 29.372, 78.135, 5)
    names = [p["name"] for p in places]
    assert "Government Inter College" in names
    assert "Kundan Hospital" in names
    assert "Bukhara Road" in names
    assert "Far Away Delhi School" not in names  # outside radius
    assert all(p["source"] == "OpenStreetMap" for p in places)
