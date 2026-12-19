
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getSummary, getRiskOverview } from "../services/analyticsService";
import { getComplaints } from "../services/complaintService";
import { getVillages } from "../services/villageService";
import LocationButton from "../assets/components/LocationButton";
// import WeatherCard from "../components/WeatherCard";
import WeatherCard from "../assets/components/WeatherCard";
import AnnouncementBoard from "../assets/components/AnnouncementBoard";
import VillageInfo from "../assets/components/VillageInfo";
import "./Dashboard.css";

// python -m uvicorn app.main:app --reload
function Dashboard() {
  // Live stats/complaints from the backend; the values below are only a
  // labelled fallback while the (free-tier) backend wakes up or is down.
  const [live, setLive] = useState(null);
  const [liveComplaints, setLiveComplaints] = useState(null);
  const [riskData, setRiskData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([getSummary(), getComplaints(), getVillages(), getRiskOverview()]).then(
      ([summary, complaints, villages, risk]) => {
        if (cancelled) return;
        if (summary.status === "fulfilled") {
          setLive({
            summary: summary.value,
            villages: villages.status === "fulfilled" ? villages.value : [],
          });
        }
        if (risk.status === "fulfilled" && risk.value?.risks) {
          setRiskData(risk.value);
        }
        if (complaints.status === "fulfilled" && Array.isArray(complaints.value)) {
          setLiveComplaints(complaints.value.slice(0, 4));
        }
      }
    );
    return () => { cancelled = true; };
  }, []);

  const population = live?.villages?.reduce((sum, v) => sum + (v.population || 0), 0);
  const stats = live
    ? [
        { icon: "🏠", title: "Villages", value: String(live.summary.total_villages ?? live.villages.length), status: population ? `Population ${population.toLocaleString("en-IN")}` : "From live database", type: "normal" },
        { icon: "📢", title: "Total Complaints", value: String(live.summary.total_complaints ?? 0), status: `${live.summary.complaints_by_status?.pending ?? 0} pending`, type: "warning" },
        { icon: "⚡", title: "Active Outages", value: String(live.summary.active_outages ?? 0), status: "From live database", type: "danger" },
        { icon: "🤖", title: "AI Predictions", value: String(live.summary.total_predictions ?? 0), status: "Water + crop models", type: "normal" },
      ]
    : [
        { icon: "🏠", title: "Villages", value: "—", status: "Loading live data…", type: "normal" },
        { icon: "📢", title: "Total Complaints", value: "—", status: "Loading live data…", type: "warning" },
        { icon: "⚡", title: "Active Outages", value: "—", status: "Loading live data…", type: "danger" },
        { icon: "🤖", title: "AI Predictions", value: "—", status: "Loading live data…", type: "normal" },
      ];
const modules = [
  {
    icon: "🤝",
    title: "Community Hub",
    description: "Read village updates, organise community tasks and find important services in one place.",
    path: "/community",
    button: "Open Community Hub",
  },
  {
    icon: "🗺️",
    title: "Village Map",
    description:
      "Explore houses, roads, farms, schools, water tanks and electricity infrastructure.",
    path: "/map",
    button: "Open Map",
  },
  {
    icon: "📢",
    title: "Complaints",
    description:
      "View and manage complaints reported by villagers.",
    path: "/complaints",
    button: "View Complaints",
  },
  {
    icon: "💧",
    title: "Water Prediction",
    description:
      "Monitor water levels and identify possible shortage risks.",
    path: "/water-prediction",
    button: "Check Water",
  },
  {
    icon: "🌱",
    title: "Crop Health",
    description:
      "Monitor crop conditions and identify agricultural risks using AI.",
    path: "/crop-health",
    button: "View Crops",
  },
  {
    icon: "⚡",
    title: "Electricity",
    description:
      "Monitor electricity infrastructure and possible failure risks.",
    path: "/electricity",
    button: "Check Electricity",
  },
  {
    icon: "📊",
    title: "Analytics",
    description:
      "Analyze village data, trends, risks and development indicators.",
    path: "/analytics",
    button: "View Analytics",
  },

  // ================= INFRASTRUCTURE =================
  {
    icon: "🏗️",
    title: "Infrastructure",
    description:
      "Manage village infrastructure such as schools, hospitals, roads, water facilities and other public resources.",
    path: "/infrastructure",
    button: "Manage Infrastructure",
  },
];
<LocationButton />

  const complaints = liveComplaints
    ? liveComplaints.map((c) => ({
        id: `#${c.id}`,
        category: c.category,
        location: c.location,
        priority: c.priority || "—",
        status: (c.status || "pending").replace("_", " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
      }))
    : [];

  return (
    <div className="dashboard">

      {/* ================= MAIN ================= */}
      {/* python -m uvicorn app.main:app --reload */}

      <main className="dashboard-main">

        {/* Page heading */}

        <section className="dashboard-heading">

          <div>
            <span className="dashboard-label">
              GRAMVERSE OVERVIEW
            </span>

            <h1>
              Village Dashboard
            </h1>

            <p>
              Monitor your village, identify risks and make
              data-driven development decisions.
            </p>
          </div>

          <Link to="/map" className="map-button">
            🗺️ Explore Village Map
          </Link>

        </section>


        {/* ================= STAT CARDS ================= */}

        <section className="stats-grid">

          {stats.map((stat) => (

            <div
              className={`stat-card ${stat.type}`}
              key={stat.title}
            >

              <div className="stat-top">

                <div className="stat-icon">
                  {stat.icon}
                </div>

                <span className="stat-menu">
                  ⋮
                </span>

              </div>

              <h3>
                {stat.title}
              </h3>

              <div className="stat-value">
                {stat.value}
              </div>

              <p>
                {stat.status}
              </p>

            </div>

          ))}

        </section>


        {/* ================= RISK OVERVIEW (LIVE) ================= */}

        <section className="dashboard-grid">

          <div className="panel risk-panel">

            <div className="panel-header">

              <div>
                <span className="panel-label">
                  RISK INDICATORS (LIVE)
                </span>

                <h2>
                  Village Risk Overview
                </h2>
              </div>

              <span className="risk-status">
                {riskData ? "From live reports" : "Loading live data…"}
              </span>

            </div>

            {riskData ? (
              <>
                <div className="risk-list">
                  {riskData.risks.map((risk) => (
                    <div className="risk-item" key={risk.key}>
                      <div className="risk-info">
                        <span className="risk-icon">{risk.icon}</span>
                        <div>
                          <strong>{risk.label}</strong>
                          <small>
                            {risk.open_complaints} open complaint{risk.open_complaints === 1 ? "" : "s"}
                            {risk.active_outage_reports > 0
                              ? ` · ${risk.active_outage_reports} active outage report${risk.active_outage_reports === 1 ? "" : "s"}`
                              : ""}
                            {risk.locations?.length ? ` · ${risk.locations.join(", ")}` : ""}
                          </small>
                        </div>
                      </div>
                      <div className="risk-right">
                        <strong>{risk.score}%</strong>
                        <span className={risk.level.toLowerCase()}>{risk.level}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="risk-method">
                  Computed from open complaints and active outage reports
                  (last 24 hours) in the live database — not sample data.
                </p>
              </>
            ) : (
              <p className="risk-method">
                Loading live risk data from the backend…
              </p>
            )}

          </div>

          {/* ================= VILLAGE HEALTH (LIVE) ================= */}

          <div className="panel health-panel">

            <div className="panel-header">

              <div>
                <span className="panel-label">
                  VILLAGE STATUS (LIVE)
                </span>

                <h2>
                  Overall Health
                </h2>
              </div>

            </div>

            {riskData ? (
              <>
                <div
                  className="health-circle"
                  style={{
                    background: `conic-gradient(#1f9d55 ${riskData.health.score * 3.6}deg, #dff3e7 0deg)`,
                  }}
                >
                  <div className="health-inner">
                    <div className="health-number">
                      {riskData.health.score}%
                    </div>
                    <div className="health-text">
                      {riskData.health.label}
                    </div>
                  </div>
                </div>

                <div className="health-details">
                  {riskData.health.components.map((component) => (
                    <div key={component.label}>
                      <span>{component.label}</span>
                      <strong>
                        {component.score === null || component.score === undefined
                          ? "No data yet"
                          : `${component.score}%`}
                      </strong>
                    </div>
                  ))}
                </div>

                <p className="risk-method">
                  Based on {riskData.health.open_complaints} open of{" "}
                  {riskData.health.total_complaints} complaints and{" "}
                  {riskData.health.active_outage_reports} active outage
                  report{riskData.health.active_outage_reports === 1 ? "" : "s"}.
                </p>
              </>
            ) : (
              <p className="risk-method">
                Loading live village health from the backend…
              </p>
            )}

          </div>

        </section>


        {/* Mausam, sarkari yojana, announcements */}
        <section className="dashboard-live">
          <WeatherCard />
          <VillageInfo />
          <AnnouncementBoard />
        </section>


        {/* ================= MODULES ================= */}

        <section className="modules-section">

          <div className="section-title">

            <div>
              <span className="panel-label">
                GRAMVERSE MODULES
              </span>

              <h2>
                Village Management
              </h2>
            </div>

          </div>


          <div className="module-grid">

            {modules.map((module) => (

              <Link
                to={module.path}
                className="module-card"
                key={module.title}
              >

                <div className="module-icon">
                  {module.icon}
                </div>

                <h3>
                  {module.title}
                </h3>

                <p>
                  {module.description}
                </p>

                <span className="module-button">
                  {module.button} →
                </span>

              </Link>

            ))}

          </div>

        </section>


        {/* ================= COMPLAINTS ================= */}

        <section className="panel complaints-panel">

          <div className="panel-header">

            <div>

              <span className="panel-label">
                RECENT ACTIVITY
              </span>

              <h2>
                Recent Complaints
              </h2>

            </div>

            <Link
              to="/complaints"
              className="view-all"
            >
              View All →
            </Link>

          </div>


          <div className="complaints-table-wrapper">

            <table className="complaints-table">

              <thead>

                <tr>
                  <th>ID</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                </tr>

              </thead>

              <tbody>

                {complaints.map((complaint) => (

                  <tr key={complaint.id}>

                    <td>
                      <strong>
                        {complaint.id}
                      </strong>
                    </td>

                    <td>
                      {complaint.category}
                    </td>

                    <td>
                      {complaint.location}
                    </td>

                    <td>

                      <span
                        className={`priority ${complaint.priority.toLowerCase()}`}
                      >
                        {complaint.priority}
                      </span>

                    </td>

                    <td>

                      <span
                        className={`status ${complaint.status
                          .toLowerCase()
                          .replace(" ", "-")}`}
                      >
                        {complaint.status}
                      </span>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        </section>


        {/* ================= QUICK ACTIONS ================= */}

        <section className="quick-actions">

          <h2>
            Quick Actions
          </h2>

          <div className="quick-grid">

            <Link to="/complaints">
              <span>📢</span>
              Report Complaint
            </Link>

            <Link to="/map">
              <span>🗺️</span>
              Open Village Map
            </Link>

            <Link to="/water-prediction">
              <span>💧</span>
              Check Water Risk
            </Link>

            <Link to="/analytics">
              <span>📊</span>
              View Analytics
            </Link>

          </div>

        </section>

      </main>


      {/* ================= FOOTER ================= */}

      <footer className="dashboard-footer">

        <p>
          🌿 GramVerse — AI Powered Digital Twin for Rural Development
        </p>

        <span>
          © 2026 GramVerse
        </span>

      </footer>

    </div>
  );
}

export default Dashboard;