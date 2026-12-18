import { get } from "./api";

// Real nearby places for the village map, from OpenStreetMap.
// Primary route: GramVerse backend /map/places (fetches + caches OSM).
// Fallback (older backend deploy without that endpoint): fetch the OSM
// API map extract directly in the browser and parse it here. Either way
// only real OSM features are returned — never sample/invented places.

const CACHE_KEY = "gramverse_osm_places_v1";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const CATEGORY_RULES = [
  ["school", (t) => ["school", "college", "university", "kindergarten"].includes(t.amenity)],
  ["hospital", (t) => ["hospital", "clinic", "doctors", "pharmacy", "dentist"].includes(t.amenity)],
  [
    "panchayat",
    (t) =>
      ["townhall", "police", "post_office", "bank", "courthouse"].includes(t.amenity) ||
      t.office === "government",
  ],
  [
    "water",
    (t) =>
      ["drinking_water", "water_point"].includes(t.amenity) ||
      ["water_tower", "water_works", "reservoir_covered", "water_well"].includes(t.man_made),
  ],
  ["electricity", (t) => ["substation", "generator", "plant", "transformer"].includes(t.power)],
  ["agriculture", (t) => ["farmland", "orchard", "meadow"].includes(t.landuse)],
  [
    "house",
    (t) =>
      ["village", "town", "hamlet", "suburb", "neighbourhood", "isolated_dwelling"].includes(
        t.place
      ),
  ],
  [
    "road",
    (t) => ["trunk", "primary", "secondary", "tertiary"].includes(t.highway) && Boolean(t.name),
  ],
];

function categorize(tags) {
  for (const [category, test] of CATEGORY_RULES) {
    if (test(tags)) return category;
  }
  return null;
}

function distanceKm(lat1, lng1, lat2, lng2) {
  const r = 6371;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

function parseOsmXml(xmlText, centerLat, centerLng, radiusKm) {
  const doc = new DOMParser().parseFromString(xmlText, "text/xml");
  const nodeCoords = new Map();
  const places = [];
  const seen = new Set();

  const tagsOf = (el) => {
    const tags = {};
    el.querySelectorAll(":scope > tag").forEach((t) => {
      tags[t.getAttribute("k")] = t.getAttribute("v");
    });
    return tags;
  };

  const add = (category, name, lat, lng, tags) => {
    const dist = distanceKm(centerLat, centerLng, lat, lng);
    if (dist > radiusKm) return;
    const key =
      category === "road"
        ? `${category}|${name}`
        : `${category}|${name}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    places.push({
      category,
      name: name || null,
      latitude: lat,
      longitude: lng,
      distance_km: Math.round(dist * 100) / 100,
      osm_type:
        tags.amenity || tags.place || tags.highway || tags.power || tags.landuse || tags.man_made || tags.office,
      source: "OpenStreetMap",
    });
  };

  doc.querySelectorAll("node").forEach((node) => {
    const lat = parseFloat(node.getAttribute("lat"));
    const lng = parseFloat(node.getAttribute("lon"));
    nodeCoords.set(node.getAttribute("id"), [lat, lng]);
    const tags = tagsOf(node);
    const category = categorize(tags);
    if (category) add(category, tags.name || tags["name:en"], lat, lng, tags);
  });

  doc.querySelectorAll("way").forEach((way) => {
    const tags = tagsOf(way);
    const category = categorize(tags);
    if (!category) return;
    const coords = [];
    way.querySelectorAll(":scope > nd").forEach((nd) => {
      const c = nodeCoords.get(nd.getAttribute("ref"));
      if (c) coords.push(c);
    });
    if (!coords.length) return;
    const lat = coords.reduce((s, c) => s + c[0], 0) / coords.length;
    const lng = coords.reduce((s, c) => s + c[1], 0) / coords.length;
    add(category, tags.name || tags["name:en"], lat, lng, tags);
  });

  return places.sort((a, b) => a.distance_km - b.distance_km).slice(0, 150);
}

async function fetchDirectFromOsm(lat, lng, radiusKm) {
  const dlat = radiusKm / 111;
  const dlng = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2));
  const bbox = `${(lng - dlng).toFixed(5)},${(lat - dlat).toFixed(5)},${(lng + dlng).toFixed(5)},${(lat + dlat).toFixed(5)}`;
  const response = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`);
  if (!response.ok) throw new Error(`OpenStreetMap request failed (${response.status})`);
  const xmlText = await response.text();
  return parseOsmXml(xmlText, lat, lng, radiusKm);
}

export async function getNearbyPlaces(lat, lng, radiusKm = 5) {
  const cacheId = `${lat.toFixed(3)},${lng.toFixed(3)},${radiusKm}`;
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (cached && cached.id === cacheId && Date.now() - cached.at < CACHE_TTL_MS) {
      return cached.places;
    }
  } catch {
    // cache is best-effort only
  }

  let places;
  try {
    const data = await get(`/map/places?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`);
    places = data.places || [];
  } catch {
    // Backend may not have the endpoint yet (manual deploy pending) —
    // go straight to OpenStreetMap so the map still shows real data.
    places = await fetchDirectFromOsm(lat, lng, radiusKm);
  }

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ id: cacheId, at: Date.now(), places }));
  } catch {
    // ignore storage quota errors
  }
  return places;
}
