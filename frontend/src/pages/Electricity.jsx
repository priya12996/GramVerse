import { useState, useEffect } from "react";
import { getOutages, reportOutage, updateOutageStatus } from "../services/electricityService";
import { useAuth } from "../hooks/useAuth";

const statusColors = { reported: "#c0392b", in_progress: "#b08800", resolved: "#1a7f37" };

function Electricity() {
  const [outages, setOutages] = useState([]);
  const [form, setForm] = useState({ area: "", description: "" });
  const [message, setMessage] = useState("");
  const { user } = useAuth();

  const loadOutages = async () => {
    try {
      const data = await getOutages();
      setOutages(data);
    } catch (error) {
      console.error(error);
      setMessage("Unable to load outages.");
    }
  };

  useEffect(() => {
    loadOutages();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await reportOutage({ ...form, reported_by: user?.id || null });
      setForm({ area: "", description: "" });
      loadOutages();
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Failed to report outage.");
    }
  };

  const cycleStatus = async (outage) => {
    const next = outage.status === "reported" ? "in_progress" : outage.status === "in_progress" ? "resolved" : "reported";
    try {
      await updateOutageStatus(outage.id, next);
      loadOutages();
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="gv-page gv-page-narrow">
      <h1 className="gv-page-title">⚡ Electricity Outages</h1>
      <p className="gv-subtitle">
        Report a power outage or check the status of ones already reported nearby.
      </p>

      <form onSubmit={handleSubmit} className="gv-card" style={{ marginBottom: "28px" }}>
        <div className="gv-field">
          <label className="gv-label">Area / Locality</label>
          <input name="area" value={form.area} onChange={handleChange} required className="gv-input" />
        </div>
        <div className="gv-field">
          <label className="gv-label">Description (optional)</label>
          <textarea name="description" value={form.description} onChange={handleChange} rows={2} className="gv-textarea" />
        </div>
        <button type="submit" className="gv-btn gv-btn-primary">Report Outage</button>
      </form>

      {message && <p className="gv-alert gv-alert-warning" role="alert">{message}</p>}

      {outages.map((o) => (
        <div key={o.id} className="gv-card" style={{ padding: "18px 20px", marginBottom: "14px" }}>
          <h3 style={{ margin: "0 0 8px" }}>{o.area}</h3>
          {o.description && <p style={{ margin: "0 0 8px" }}>{o.description}</p>}
          <p style={{ margin: "0 0 8px", color: statusColors[o.status], fontWeight: "bold" }}>
            Status: {o.status.replace("_", " ")}
          </p>
          {user && (
            <button className="gv-btn gv-btn-ghost" onClick={() => cycleStatus(o)} style={{ fontSize: "13px", padding: "7px 13px" }}>
              Advance Status
            </button>
          )}
        </div>
      ))}

      {outages.length === 0 && <div className="gv-empty">No outages reported. ✅</div>}
    </div>
  );
}

export default Electricity;