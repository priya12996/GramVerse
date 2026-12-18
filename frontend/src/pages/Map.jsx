import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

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
import { getComplaints } from "../services/complaintService";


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
  house: "Settlement (OSM me naam nahi hai)",
  school: "School (OSM me naam nahi hai)",
  hospital: "Health facility (OSM me naam nahi hai)",
  water: "Water point (OSM me naam nahi hai)",
  electricity: "Electricity facility (OSM me naam nahi hai)",
  agriculture: "Agricultural land (OSM me naam nahi hai)",
  panchayat: "Government office (OSM me naam nahi hai)",
  road: "Road (OSM me naam nahi hai)",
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
    getComplaints()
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
    <div
      style={{
        padding: "30px",
        maxWidth: "1200px",
        margin: "auto",
      }}
    >

      <Link to="/">← Back to Home</Link>

      <h1 style={{ marginBottom: "5px" }}>
        🗺️ GramVerse Village Map
      </h1>

      <p style={{ color: "#555" }}>
        Registered village ke aas-paas ki asli jagahen — schools,
        hospitals, roads, paani, bijli — OpenStreetMap ke real data se.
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
          "📍 OpenStreetMap se aas-paas ki real jagahen load ho rahi hain…"}
        {placesState === "ready" && (
          <>
            📍 <strong>OpenStreetMap se real data:</strong> village ke 5 km
            ke andar <strong>{places.length} asli jagahen</strong> mili
            hain. Kisi category me data na mile to woh khaali dikhegi —
            nakli point nahi banaya jata.{" "}
            {complaints.length > 0 &&
              complaintsWithCoords.length === 0 &&
              `Database me ${complaints.length} complaints hain, lekin unke coordinates saved nahi hain, isliye complaint markers map par nahi dikh rahe.`}
          </>
        )}
        {placesState === "error" &&
          "⚠️ OpenStreetMap se real data abhi load nahi ho paaya. Map par sirf registered village dikh raha hai — sample points nahi dikhaye jate. Thodi der baad page refresh karein."}
      </p>


      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "20px",
          padding: "15px",
          border: "1px solid #ddd",
          borderRadius: "10px",
          background: "#fafafa",
        }}
      >
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
          <span key={key}>
            {label}
            {key === "complaint"
              ? ` (${complaintsWithCoords.length})`
              : ` (${categoryCounts[key] || 0})`}
          </span>
        ))}
      </div>


      {user && (
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            marginBottom: "20px",
            padding: "10px 15px",
            cursor: "pointer",
          }}
        >
          {showForm ? "Cancel" : "+ Add Village"}
        </button>
      )}

    

      {showForm && (
        <form
          onSubmit={handleSubmit}
          style={{
            marginBottom: "30px",
            border: "1px solid #ddd",
            padding: "20px",
            borderRadius: "10px",
          }}
        >
          {/* Village Name */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Village name"
              required
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          {/* District */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="district"
              value={form.district}
              onChange={handleChange}
              placeholder="District"
              required
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          {/* State */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="state"
              value={form.state}
              onChange={handleChange}
              placeholder="State"
              required
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          {/* Latitude */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="latitude"
              value={form.latitude}
              onChange={handleChange}
              placeholder="Latitude (e.g. 28.6142)"
              type="number"
              step="any"
              required
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          {/* Longitude */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="longitude"
              value={form.longitude}
              onChange={handleChange}
              placeholder="Longitude (e.g. 77.2092)"
              type="number"
              step="any"
              required
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          {/* Population */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="population"
              value={form.population}
              onChange={handleChange}
              placeholder="Population"
              type="number"
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          {/* Area */}

          <div style={{ marginBottom: "10px" }}>
            <input
              name="area"
              value={form.area}
              onChange={handleChange}
              placeholder="Area (sq km)"
              type="number"
              step="any"
              style={{
                width: "100%",
                padding: "10px",
              }}
            />
          </div>

          <button type="submit">
            Save Village
          </button>
        </form>
      )}


      {message && (
        <p
          style={{
            padding: "10px",
            background: "#f5f5f5",
            borderRadius: "6px",
          }}
        >
          {message}
        </p>
      )}

      <div
        style={{
          width: "100%",
          height: "600px",
          borderRadius: "12px",
          overflow: "hidden",
          border: "1px solid #ddd",
          marginBottom: "30px",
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
                    <strong>Village se doori:</strong> {place.distance_km} km
                  </p>
                  <p
                    style={{
                      margin: "8px 0 0",
                      color: "#065f46",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  >
                    ✅ OpenStreetMap se real data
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
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      

      <h2>Registered Villages</h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "15px",
        }}
      >
        {villages.map((village) => (
          <div
            key={village.id}
            style={{
              border: "1px solid #ddd",
              borderRadius: "8px",
              padding: "15px",
            }}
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
                📍 Location (latitude/longitude) abhi add nahi hai,
                isliye ye village map par marker ke roop me nahi
                dikh raha.
              </p>
            )}

            {user && (
              <button
                onClick={() =>
                  handleDelete(village.id)
                }
                style={{
                  fontSize: "13px",
                }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      {villages.length === 0 && (
        <p>No villages added yet.</p>
      )}
    </div>
  );
}

export default Map;
