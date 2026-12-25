import { useEffect, useState } from "react";
import { predictCrop } from "../services/cropService";
import { getWeather } from "../services/weatherService";
import { loadCropModel, predictCropML } from "../ml/cropModel";

const riskColors = { low: "#1a7f37", medium: "#b08800", high: "#c0392b" };
const pretty = (name) => name.replace(/\b\w/g, (c) => c.toUpperCase());

function CropHealth() {
  // ML model inputs (the 3 features the model was trained on).
  const [ml, setMl] = useState({ temperature: "", humidity: "", rainfall: "100" });
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [mlResult, setMlResult] = useState(null);
  const [mlError, setMlError] = useState("");
  const [weatherNote, setWeatherNote] = useState("");

  // Existing backend rule-based advisory (kept as a secondary section).
  const [form, setForm] = useState({ soil_type: "loamy", season: "kharif", rainfall_mm: "", location: "" });
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("");

  // Prefill temperature/humidity from live Bijnor weather (Open-Meteo).
  useEffect(() => {
    getWeather(29.372, 78.135)
      .then((data) => {
        const cur = data?.current;
        if (cur?.temperature_2m != null && cur?.relative_humidity_2m != null) {
          // Only prefill fields the user has not already typed into.
          setMl((prev) => ({
            ...prev,
            temperature: prev.temperature === "" ? String(Math.round(cur.temperature_2m)) : prev.temperature,
            humidity: prev.humidity === "" ? String(Math.round(cur.relative_humidity_2m)) : prev.humidity,
          }));
          setWeatherNote("Temperature & humidity prefilled from live Bijnor weather — edit if needed. Rainfall = your season total (mm).");
        }
      })
      .catch(() => setWeatherNote("Weather unavailable — enter values manually. Rainfall = season total (mm)."))
      .finally(() => setWeatherLoading(false));
  }, []);

  const handleMlSubmit = async (e) => {
    e.preventDefault();
    setMlError("");
    try {
      const model = await loadCropModel();
      setMlResult(predictCropML(model, ml.temperature, ml.humidity, ml.rainfall));
    } catch (error) {
      console.error(error);
      setMlError("Model could not load. Please retry.");
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setResult(null);
    try {
      const data = await predictCrop({ ...form, rainfall_mm: Number(form.rainfall_mm) });
      setResult(data);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Prediction failed.");
    }
  };

  return (
    <div className="gv-page gv-page-narrow" style={{ maxWidth: "640px" }}>
      <h1 className="gv-page-title">🌱 Crop Health Advisory</h1>

      <form onSubmit={handleMlSubmit} className="gv-card">
        <h3 style={{ margin: "0 0 4px" }}>Crop Recommendation (ML)</h3>
        <p style={{ margin: "0 0 12px", color: "#555", fontSize: "0.9em" }}>
          Random Forest model · trained on 2,200 records · test accuracy 93.6%
        </p>
        {weatherLoading ? (
          <p style={{ margin: "0 0 12px", fontSize: "0.9em" }}>Loading live Bijnor weather…</p>
        ) : weatherNote ? (
          <p style={{ margin: "0 0 12px", fontSize: "0.9em" }}>{weatherNote}</p>
        ) : null}

        <div className="gv-field">
          <label className="gv-label">Temperature (°C)</label>
          <input type="number" step="any" min="-10" max="60" required className="gv-input"
            placeholder={weatherLoading ? "Loading…" : "e.g. 25"} value={ml.temperature} onChange={(e) => setMl({ ...ml, temperature: e.target.value })} />
        </div>
        <div className="gv-field">
          <label className="gv-label">Humidity (%)</label>
          <input type="number" step="any" min="0" max="100" required className="gv-input"
            placeholder={weatherLoading ? "Loading…" : "e.g. 65"} value={ml.humidity} onChange={(e) => setMl({ ...ml, humidity: e.target.value })} />
        </div>
        <div className="gv-field">
          <label className="gv-label">Rainfall (mm)</label>
          <input type="number" step="any" min="0" max="1000" required className="gv-input"
            value={ml.rainfall} onChange={(e) => setMl({ ...ml, rainfall: e.target.value })} />
        </div>
        <button type="submit" className="gv-btn gv-btn-primary" style={{ width: "100%" }}
          disabled={weatherLoading && (ml.temperature === "" || ml.humidity === "")}>
          {weatherLoading && (ml.temperature === "" || ml.humidity === "") ? "Loading live weather…" : "Recommend Crop"}
        </button>
        {mlError && <p className="gv-alert gv-alert-error" role="alert" style={{ marginTop: "12px" }}>{mlError}</p>}
        {mlResult && (
          <div style={{ marginTop: "16px" }}>
            {mlResult.map((r, i) => (
              <p key={r.crop} style={{ margin: "0 0 6px", fontWeight: i === 0 ? "bold" : "normal" }}>
                {i + 1}. {pretty(r.crop)} — {Math.round(r.confidence * 100)}%
              </p>
            ))}
            <p style={{ margin: "8px 0 0", color: "#555", fontSize: "0.9em" }}>
              Runs in your browser. Confirm with soil testing / local agriculture officer.
            </p>
          </div>
        )}
      </form>

      <div className="gv-card" style={{ marginTop: "20px" }}>
        <h3 style={{ margin: "0 0 6px" }}>Leaf photo check (CNN model)</h3>
        <p style={{ margin: 0 }}>
          <a href="https://disease-detection-ml-model.vercel.app" target="_blank" rel="noreferrer">
            Open Disease Detection →
          </a>{" "}
          Upload a leaf photo to detect disease.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="gv-card" style={{ marginTop: "20px" }}>
        <h3 style={{ margin: "0 0 12px" }}>Soil & Season Advisory</h3>
        <div className="gv-field">
          <label className="gv-label">Soil Type</label>
          <select name="soil_type" value={form.soil_type} onChange={handleChange} className="gv-select">
            <option value="loamy">Loamy</option>
            <option value="sandy">Sandy</option>
            <option value="clay">Clay</option>
            <option value="black">Black</option>
          </select>
        </div>
        <div className="gv-field">
          <label className="gv-label">Season</label>
          <select name="season" value={form.season} onChange={handleChange} className="gv-select">
            <option value="kharif">Kharif</option>
            <option value="rabi">Rabi</option>
          </select>
        </div>
        <div className="gv-field">
          <label className="gv-label">Rainfall (mm)</label>
          <input name="rainfall_mm" type="number" value={form.rainfall_mm} onChange={handleChange} required className="gv-input" />
        </div>
        <div className="gv-field">
          <label className="gv-label">Location (optional)</label>
          <input name="location" value={form.location} onChange={handleChange} className="gv-input" />
        </div>
        <button type="submit" className="gv-btn gv-btn-primary" style={{ width: "100%" }}>Get Recommendation</button>
      </form>

      {message && <p className="gv-alert gv-alert-error" role="alert" style={{ marginTop: "16px" }}>{message}</p>}

      {result && (
        <div className="gv-card" style={{ marginTop: "20px", borderLeft: "4px solid var(--gv-accent)" }}>
          <h3 style={{ margin: "0 0 8px" }}>Recommended Crops</h3>
          <p style={{ margin: "0 0 8px" }}>{result.crops.join(", ")}</p>
          <p style={{ margin: "0 0 8px", color: riskColors[result.risk] || "#333", fontWeight: "bold" }}>
            Risk: {result.risk.toUpperCase()}
          </p>
          <p style={{ margin: 0, color: "#555" }}>{result.note}</p>
        </div>
      )}
    </div>
  );
}

export default CropHealth;
