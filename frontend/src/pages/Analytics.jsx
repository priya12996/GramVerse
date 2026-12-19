import { useState, useEffect } from "react";
import { getSummary } from "../services/analyticsService";

function Analytics() {
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    getSummary()
      .then(setSummary)
      .catch((error) => {
        console.error(error);
        setMessage("Unable to load analytics.");
      });
  }, []);

  return (
    <div className="gv-page">
      <h1 className="gv-page-title">📊 Village Analytics</h1>
      <p className="gv-subtitle">Live statistics pulled from the GramVerse backend.</p>

      {message && <p className="gv-alert gv-alert-warning" role="alert">{message}</p>}
      {!summary && !message && <p className="gv-muted">Analytics load ho raha hai…</p>}

      {summary && (
        <>
          <div className="gv-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
            <StatCard label="Villages" value={summary.total_villages} />
            <StatCard label="Complaints" value={summary.total_complaints} />
            <StatCard label="Predictions Run" value={summary.total_predictions} />
            <StatCard label="Active Outages" value={summary.active_outages} />
          </div>

          <div className="gv-card" style={{ marginTop: "30px" }}>
            <h3 style={{ marginBottom: "12px", color: "var(--gv-heading)" }}>Complaints by Category</h3>
            <BreakdownList data={summary.complaints_by_category} />
          </div>

          <div className="gv-card" style={{ marginTop: "20px" }}>
            <h3 style={{ marginBottom: "12px", color: "var(--gv-heading)" }}>Complaints by Status</h3>
            <BreakdownList data={summary.complaints_by_status} />
          </div>

          <div className="gv-card" style={{ marginTop: "20px" }}>
            <h3 style={{ marginBottom: "12px", color: "var(--gv-heading)" }}>Predictions by Type</h3>
            <BreakdownList data={summary.predictions_by_type} />
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="gv-card" style={{ textAlign: "center", padding: "22px 16px" }}>
      <div style={{ fontSize: "32px", fontWeight: 800, color: "var(--gv-primary)" }}>{value}</div>
      <div className="gv-muted" style={{ fontSize: "14px", fontWeight: 600 }}>{label}</div>
    </div>
  );
}

function BreakdownList({ data }) {
  const entries = Object.entries(data || {});
  if (entries.length === 0) return <p className="gv-muted">No data yet.</p>;

  return (
    <div>
      {entries.map(([key, value]) => (
        <div
          key={key}
          style={{
            display: "flex", justifyContent: "space-between", gap: "16px",
            padding: "9px 2px", borderBottom: "1px solid var(--gv-border)",
            fontSize: "14.5px",
          }}
        >
          <span style={{ textTransform: "capitalize" }}>{key.replaceAll("_", " ")}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

export default Analytics;