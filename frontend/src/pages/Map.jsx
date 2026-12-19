import { useState, useEffect } from "react";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  getVillages,
  createVillage,
  deleteVillage,
} from "../services/villageService";

import { useAuth } from "../hooks/useAuth";
import { getNearbyPlaces } from "../services/mapService";
import { getComplaintMapMarkers } from "../services/complaintService";


delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",

  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",

  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});


const createEmojiIcon = (emoji) =>
  L.divIcon({
    html: `
      <div style="
        font-size: 26px;
        width: 42px;
        height: 42px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: white;
        border-radius: 50%;
        border: 2px solid #333;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
      ">
        ${emoji}
      </div>
    `,
    className: "",
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    popupAnchor: [0, -20],
  });


const icons = {
  house: createEmojiIcon("🏠"),
  school: createEmojiIcon("🏫"),
  hospital: createEmojiIcon("🏥"),
  water: createEmojiIcon("💧"),
  electricity: createEmojiIcon("⚡"),
  agriculture: createEmojiIcon("🌾"),
  panchayat: createEmojiIcon("🏛️"),
  complaint: createEmojiIcon("🚨"),
  road: createEmojiIcon("🛣️"),
};



// Real places near the registered village come from OpenStreetMap
// (backend /map/places, with a direct-OSM fallback in mapService).
// There are NO sample/invented facility points on this map anymore:
// a category with no OSM data near the village simply shows nothing.
const FALLBACK_CENTER = [29.372, 78.135]; // Bijnor, UP (registered village area)

const CATEGORY_LABELS = {
  house: "🏠 Settlements",
  road: "🛣️ Roads",
  school: "🏫 Schools",
  hospital: "🏥 Hospitals",
  water: "💧 Water",
  electricity: "⚡ Electricity",
  agriculture: "🌾 Agriculture",
  panchayat: "🏛️ Panchayat / Govt",
  complaint: "🚨 Complaints",
};

const FALLBACK_NAMES = {
  house: "Settlement (unnamed in OSM)",
  school: "School (unnamed in OSM)",
  hospital: "Health facility (unnamed in OSM)",
  water: "Water point (unnamed in OSM)",
  electricity: "Electricity facility (unnamed in OSM)",
  agriculture: "Agricultural land (unnamed in OSM)",
  panchayat: "Government office (unnamed in OSM)",
  road: "Road (unnamed in OSM)",
};



function Map() {
  const [villages, setVillages] = useState([]);
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [places, setPlaces] = useState([]);
  const [placesState, setPlacesState] = useState("idle"); // idle|loading|ready|error
  const [complaints, setComplaints] = useState([]);

  const { user } = useAuth();


  const [form, setForm] = useState({
    name: "",
    district: "",
    state: "",
    latitude: "",
    longitude: "",
    population: "",
    area: "",
  });


  const fetchVillages = async () => {
    try {
      const data = await getVillages();
      return data;
    } catch (error) {
      console.error("Error loading villages:", error);
      throw error;
    }
  };

  

  useEffect(() => {
    let isMounted = true;

    const loadInitialVillages = async () => {
      try {
        const data = await fetchVillages();

        if (isMounted) {
          setVillages(data);
        }
      } catch {
        if (isMounted) {
          setMessage("Unable to load villages.");
        }
      }
    };

    loadInitialVillages();

    return () => {
      isMounted = false;
    };
  }, []);


  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

 

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setMessage("");

      await createVillage({
        ...form,

        latitude: form.latitude
          ? Number(form.latitude)
          : null,

        longitude: form.longitude
          ? Number(form.longitude)
          : null,

        population: form.population
          ? Number(form.population)
          : null,

        area: form.area
          ? Number(form.area)
          : null,
      });

      // Reset form
      setForm({
        name: "",
        district: "",
        state: "",
        latitude: "",
        longitude: "",
        population: "",
        area: "",
      });

      setShowForm(false);

      // Refresh village list
      const updatedVillages = await fetchVillages();
      setVillages(updatedVillages);

      setMessage("Village added successfully.");
    } catch (error) {
      console.error("Error adding village:", error);

      setMessage(
        error.message || "Failed to add village."
      );
    }
  };


  const handleDelete = async (id) => {
    try {
      setMessage("");

      await deleteVillage(id);

      // Refresh village list
      const updatedVillages = await fetchVillages();
      setVillages(updatedVillages);

      setMessage("Village deleted successfully.");
    } catch (error) {
      console.error("Error deleting village:", error);

      setMessage("Failed to delete village.");
    }
  };

  

  // Centre on the first real registered village that has coordinates
  // (from the backend); nearby real places are fetched around it.
  const villagesWithCoords = villages.filter(
    (village) =>
      Number.isFinite(Number(village.latitude)) &&
      Number.isFinite(Number(village.longitude)) &&
      Number(village.latitude) !== 0 &&
      Number(village.longitude) !== 0
  );

  const mapCenter = villagesWithCoords.length
    ? [
        Number(villagesWithCoords[0].latitude),
        Number(villagesWithCoords[0].longitude),
      ]
    : FALLBACK_CENTER;


  const getObjectEmoji = (type) => {
    const emojiMap = {
      house: "🏠",
      school: "🏫",
      hospital: "🏥",
      water: "💧",
      electricity: "⚡",
      agriculture: "🌾",
      panchayat: "🏛️",
      complaint: "🚨",
      road: "🛣️",
    };

    return emojiMap[type] || "📍";
  };


  const centerLat = mapCenter[0];
  const centerLng = mapCenter[1];

  useEffect(() => {
    let isMounted = true;
    setPlacesState("loading");
    getNearbyPlaces(centerLat, centerLng, 5)
      .then((data) => {
        if (!isMounted) return;
        setPlaces(data);
        setPlacesState("ready");
      })
      .catch(() => {
        if (!isMounted) return;
        setPlaces([]);
        setPlacesState("error");
      });
    return () => {
      isMounted = false;
    };
  }, [centerLat, centerLng]);

  useEffect(() => {
    let isMounted = true;
    getComplaintMapMarkers()
      .then((data) => {
        if (isMounted) setComplaints(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (isMounted) setComplaints([]);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Complaint markers only when a complaint actually has coordinates
  // in the database — never invent a location for one.
  const complaintsWithCoords = complaints.filter(
    (c) =>
      Number.isFinite(Number(c.latitude)) &&
      Number.isFinite(Number(c.longitude)) &&
      Number(c.latitude) !== 0 &&
      Number(c.longitude) !== 0
  );

  const categoryCounts = places.reduce((acc, place) => {
    acc[place.category] = (acc[place.category] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="gv-page">
      <h1 className="gv-page-title">
        🗺️ GramVerse Village Map
      </h1>

      <p className="gv-subtitle" style={{ marginBottom: "16px" }}>
        Real places around the registered village — schools, hospitals,
        roads, water and electricity — from real OpenStreetMap data.
      </p>

      <p
        role="note"
        style={{
          padding: "10px 12px",
          background: placesState === "error" ? "#fef2f2" : "#ecfdf5",
          border: `1px solid ${placesState === "error" ? "#f87171" : "#10b981"}`,
          borderRadius: "8px",
          color: placesState === "error" ? "#991b1b" : "#065f46",
          fontSize: "14px",
          lineHeight: "1.5",
        }}
      >
        {placesState === "loading" &&
          "📍 Loading real places nearby from OpenStreetMap…"}
        {placesState === "ready" && (
          <>
            📍 <strong>Real data from OpenStreetMap:</strong> found{" "}
            <strong>{places.length} real places</strong> within 5 km of the
            village. If a category has no data it will appear empty — no fake
            points are created.{" "}
            {complaintsWithCoords.length > 0
              ? ` ${complaintsWithCoords.length} complaint(s) with a real location are shown as 🚨 markers — tap one to see its photo and status.`
              : " Complaints appear as 🚨 markers once a villager files one with their location."}
          </>
        )}
        {placesState === "error" &&
          "⚠️ Real data from OpenStreetMap could not be loaded right now. Only the registered village is shown on the map — no sample points are displayed. Please refresh the page in a little while."}
      </p>


      <div
        className="gv-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "20px",
          padding: "14px 16px",
        }}
      >
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
          <span key={key} className="gv-badge" style={{ fontSize: "13px", padding: "5px 12px" }}>
            {label}
            {key === "complaint"
              ? ` (${complaintsWithCoords.length})`
              : ` (${categoryCounts[key] || 0})`}
          </span>
        ))}
      </div>


      {user && (
        <button
          className="gv-btn gv-btn-primary"
          onClick={() => setShowForm(!showForm)}
          style={{ marginBottom: "20px" }}
        >
          {showForm ? "Cancel" : "+ Add Village"}
        </button>
      )}

    

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="gv-card"
          style={{ marginBottom: "24px" }}
        >
          {/* Village Name */}

          <div className="gv-field">
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Village name"
              required
              className="gv-input"
            />
          </div>

          {/* District */}

          <div className="gv-field">
            <input
              name="district"
              value={form.district}
              onChange={handleChange}
              placeholder="District"
              required
              className="gv-input"
            />
          </div>

          {/* State */}

          <div className="gv-field">
            <input
              name="state"
              value={form.state}
              onChange={handleChange}
              placeholder="State"
              required
              className="gv-input"
            />
          </div>

          {/* Latitude */}

          <div className="gv-field">
            <input
              name="latitude"
              value={form.latitude}
              onChange={handleChange}
              placeholder="Latitude (e.g. 28.6142)"
              type="number"
              step="any"
              required
              className="gv-input"
            />
          </div>

          {/* Longitude */}

          <div className="gv-field">
            <input
              name="longitude"
              value={form.longitude}
              onChange={handleChange}
              placeholder="Longitude (e.g. 77.2092)"
              type="number"
              step="any"
              required
              className="gv-input"
            />
          </div>

          {/* Population */}

          <div className="gv-field">
            <input
              name="population"
              value={form.population}
              onChange={handleChange}
              placeholder="Population"
              type="number"
              className="gv-input"
            />
          </div>

          {/* Area */}

          <div className="gv-field">
            <input
              name="area"
              value={form.area}
              onChange={handleChange}
              placeholder="Area (sq km)"
              type="number"
              step="any"
              className="gv-input"
            />
          </div>

          <button type="submit" className="gv-btn gv-btn-primary">
            Save Village
          </button>
        </form>
      )}


      {message && (
        <p className="gv-alert gv-alert-info" role="status">
          {message}
        </p>
      )}

      <div
        style={{
          width: "100%",
          height: "min(600px, 70vh)",
          borderRadius: "var(--gv-radius-lg)",
          overflow: "hidden",
          border: "1px solid var(--gv-border)",
          boxShadow: "var(--gv-shadow-sm)",
          marginBottom: "8px",
        }}
      >
        <MapContainer
          // Remount when the centre changes (e.g. once real villages
          // load) so the map actually moves to the real village.
          key={mapCenter.join(",")}
          center={mapCenter}
          zoom={13}
          scrollWheelZoom={true}
          style={{
            width: "100%",
            height: "100%",
          }}
        >
       

          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

        

          {villagesWithCoords.map((village) => {
            // Only villages with real coordinates get a marker —
            // never silently drop one on the Delhi sample centre.
            const latitude = Number(village.latitude);

            const longitude = Number(village.longitude);

            return (
              <Marker
                key={`village-${village.id}`}
                position={[latitude, longitude]}
              >
                <Popup>
                  <div style={{ minWidth: "200px" }}>
                    <h3 style={{ marginTop: 0 }}>
                      🏘️ {village.name}
                    </h3>

                    <p>
                      <strong>District:</strong>{" "}
                      {village.district}
                    </p>

                    <p>
                      <strong>State:</strong>{" "}
                      {village.state}
                    </p>

                    <p>
                      <strong>Latitude:</strong>{" "}
                      {village.latitude ?? "Not available"}
                    </p>

                    <p>
                      <strong>Longitude:</strong>{" "}
                      {village.longitude ?? "Not available"}
                    </p>

                    {village.population && (
                      <p>
                        <strong>Population:</strong>{" "}
                        {village.population}
                      </p>
                    )}

                    {village.area && (
                      <p>
                        <strong>Area:</strong>{" "}
                        {village.area} sq km
                      </p>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {places.map((place, index) => (
            <Marker
              key={`${place.category}-${place.name || "unnamed"}-${index}`}
              position={[place.latitude, place.longitude]}
              icon={icons[place.category] || icons.house}
            >
              <Popup>
                <div style={{ minWidth: "220px" }}>
                  <h3 style={{ marginTop: 0, marginBottom: "8px" }}>
                    {getObjectEmoji(place.category)}{" "}
                    {place.name || FALLBACK_NAMES[place.category] || "Real place"}
                  </h3>
                  <p style={{ margin: "4px 0" }}>
                    <strong>Category:</strong>{" "}
                    {CATEGORY_LABELS[place.category] || place.category}
                  </p>
                  {place.osm_type && (
                    <p style={{ margin: "4px 0" }}>
                      <strong>Type (OSM):</strong> {place.osm_type}
                    </p>
                  )}
                  <p style={{ margin: "4px 0" }}>
                    <strong>Distance from village:</strong> {place.distance_km} km
                  </p>
                  <p
                    style={{
                      margin: "8px 0 0",
                      color: "#065f46",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  >
                    ✅ Real data from OpenStreetMap
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}

          {complaintsWithCoords.map((complaint) => (
            <Marker
              key={`complaint-${complaint.id}`}
              position={[Number(complaint.latitude), Number(complaint.longitude)]}
              icon={icons.complaint}
            >
              <Popup>
                <div style={{ minWidth: "220px" }}>
                  <h3 style={{ marginTop: 0, marginBottom: "8px" }}>
                    🚨 {complaint.title}
                  </h3>
                  <p style={{ margin: "4px 0" }}>
                    <strong>Category:</strong> {complaint.category}
                  </p>
                  <p style={{ margin: "4px 0" }}>
                    <strong>Status:</strong> {complaint.status}
                  </p>
                  {complaint.location && (
                    <p style={{ margin: "4px 0" }}>
                      <strong>Location:</strong> {complaint.location}
                    </p>
                  )}
                  {complaint.description && (
                    <p style={{ margin: "4px 0" }}>{complaint.description}</p>
                  )}
                  {complaint.photo_data && (
                    <img
                      src={complaint.photo_data}
                      alt={`Photo for complaint: ${complaint.title}`}
                      style={{ width: "100%", maxHeight: "180px", objectFit: "cover",
                               borderRadius: "10px", marginTop: "8px" }}
                    />
                  )}
                  {typeof complaint.support_count === "number" && (
                    <p style={{ margin: "6px 0 0" }}>
                      ✋ {complaint.support_count} villager(s) face this problem too
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      

      <h2 className="gv-section-title">Registered Villages</h2>

      <div className="gv-grid">
        {villages.map((village) => (
          <div
            key={village.id}
            className="gv-card"
            style={{ padding: "18px 20px" }}
          >
            <h3
              style={{
                margin: "0 0 8px",
              }}
            >
              {village.name}
            </h3>

            <p
              style={{
                margin: "0 0 4px",
                color: "#555",
              }}
            >
              {village.district},{" "}
              {village.state}
            </p>

            {village.population && (
              <p
                style={{
                  margin: "0 0 4px",
                  fontSize: "14px",
                }}
              >
                Population:{" "}
                {village.population}
              </p>
            )}

            {village.area && (
              <p
                style={{
                  margin: "0 0 8px",
                  fontSize: "14px",
                }}
              >
                Area: {village.area} sq km
              </p>
            )}

            {village.latitude && village.longitude ? (
              <p
                style={{
                  margin: "0 0 8px",
                  fontSize: "13px",
                  color: "#555",
                }}
              >
                📍 {village.latitude}, {village.longitude}
              </p>
            ) : (
              <p
                style={{
                  margin: "0 0 8px",
                  fontSize: "13px",
                  color: "#92400e",
                }}
              >
                📍 Location (latitude/longitude) has not been added yet,
                so this village is not shown as a marker on the map.
              </p>
            )}

            {user && (
              <button
                className="gv-btn gv-btn-ghost"
                onClick={() =>
                  handleDelete(village.id)
                }
                style={{
                  fontSize: "13px",
                  padding: "6px 12px",
                  color: "var(--gv-danger)",
                  borderColor: "var(--gv-danger-border)",
                }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      {villages.length === 0 && (
        <div className="gv-empty">No villages added yet.</div>
      )}
    </div>
  );
}

export default Map;
