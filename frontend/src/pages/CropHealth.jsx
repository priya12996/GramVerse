import { useState } from "react";
import { predictCrop } from "../services/cropService";

const riskColors = { low: "#1a7f37", medium: "#b08800", high: "#c0392b" };

function CropHealth() {
  const [form, setForm] = useState({ soil_type: "loamy", season: "kharif", rainfall_mm: "", location: "" });
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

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
      <p className="gv-subtitle">
        Get a quick crop recommendation and risk estimate based on soil, season and rainfall.
      </p>

      <form onSubmit={handleSubmit} className="gv-card">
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