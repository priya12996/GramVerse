import { useState } from "react";
import { predictWater } from "../services/waterService";

const riskColors = { low: "#1a7f37", medium: "#b08800", high: "#c0392b" };

function WaterPrediction() {
  const [form, setForm] = useState({ rainfall_mm: "", current_level_percent: "", population: "", location: "" });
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
      const data = await predictWater({
        rainfall_mm: Number(form.rainfall_mm),
        current_level_percent: Number(form.current_level_percent),
        population: form.population ? Number(form.population) : null,
        location: form.location,
      });
      setResult(data);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Prediction failed.");
    }
  };

  return (
    <div className="gv-page gv-page-narrow" style={{ maxWidth: "640px" }}>
      <h1 className="gv-page-title">💧 Water Shortage Prediction</h1>
      <p className="gv-subtitle">
        Estimate projected water levels based on recent rainfall and current reserves.
      </p>

      <form onSubmit={handleSubmit} className="gv-card">
        <div className="gv-field">
          <label className="gv-label">Recent Rainfall (mm)</label>
          <input name="rainfall_mm" type="number" value={form.rainfall_mm} onChange={handleChange} required className="gv-input" />
        </div>

        <div className="gv-field">
          <label className="gv-label">Current Water Level (%)</label>
          <input name="current_level_percent" type="number" min="0" max="100" value={form.current_level_percent} onChange={handleChange} required className="gv-input" />
        </div>

        <div className="gv-field">
          <label className="gv-label">Population served (optional)</label>
          <input name="population" type="number" value={form.population} onChange={handleChange} className="gv-input" />
        </div>

        <div className="gv-field">
          <label className="gv-label">Location (optional)</label>
          <input name="location" value={form.location} onChange={handleChange} className="gv-input" />
        </div>

        <button type="submit" className="gv-btn gv-btn-primary" style={{ width: "100%" }}>Predict</button>
      </form>

      {message && <p className="gv-alert gv-alert-error" role="alert" style={{ marginTop: "16px" }}>{message}</p>}

      {result && (
        <div className="gv-card" style={{ marginTop: "20px", borderLeft: "4px solid var(--gv-accent)" }}>
          <h3 style={{ margin: "0 0 8px" }}>Projected Water Level: {result.projected_level}%</h3>
          <p style={{ margin: "0 0 8px", color: riskColors[result.risk] || "#333", fontWeight: "bold" }}>
            Risk: {result.risk.toUpperCase()}
          </p>
          <p style={{ margin: 0, color: "#555" }}>{result.note}</p>
        </div>
      )}
    </div>
  );
}

export default WaterPrediction;