import { useEffect, useState } from "react";
import "./Home.css";
import { STRINGS } from "../utils/i18n";
import { Link } from "react-router-dom";
import { getSummary } from "../services/analyticsService";
import { getOutages } from "../services/villager2Service";
import { getWeather } from "../services/weatherService";

function Home() {
  const [lang, setLang] = useState(() => localStorage.getItem("gramverse-lang") || "en");
  const t = STRINGS[lang] || STRINGS.en;
  // Bhasha toggle shared Header me hai — wahan badle to hero bhi badle
  useEffect(() => {
    const syncLang = () =>
      setLang(localStorage.getItem("gramverse-lang") || "en");
    window.addEventListener("gramverse-lang-change", syncLang);
    return () => window.removeEventListener("gramverse-lang-change", syncLang);
  }, []);

  // Hero Digital Twin rows show real live data; if the backend is still
  // waking up the rows keep their plain labels and stay clickable.
  const [live, setLive] = useState({});
  useEffect(() => {
    let cancelled = false;
    getSummary()
      .then((s) => {
        if (cancelled || !s) return;
        setLive((prev) => ({
          ...prev,
          villages: s.total_villages,
          cropChecks: s.predictions_by_type?.crop,
        }));
      })
      .catch(() => {});
    getOutages()
      .then((o) => {
        if (cancelled || !o) return;
        const count =
          o.summary?.paani ??
          (Array.isArray(o.reports)
            ? o.reports.filter((r) => r.outage_type === "paani").length
            : null);
        if (count == null) return;
        setLive((prev) => ({ ...prev, waterReports: count }));
      })
      .catch(() => {});
    // Bijnor coordinates — same centre the village map uses.
    getWeather(29.372, 78.135)
      .then((w) => {
        const temp = w?.current?.temperature_2m;
        if (cancelled || temp == null) return;
        setLive((prev) => ({ ...prev, temp: Math.round(temp) }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const twinRows = [
    {
      icon: "🏠",
      title: "Village",
      path: "/map",
      label:
        live.villages != null
          ? `${live.villages} villages connected`
          : "Digitally Connected",
    },
    {
      icon: "💧",
      title: "Water",
      path: "/outage",
      label:
        live.waterReports == null
          ? "Resource Monitoring"
          : live.waterReports === 0
            ? "No water outage reported"
            : `${live.waterReports} active water report${live.waterReports === 1 ? "" : "s"}`,
    },
    {
      icon: "🌾",
      title: "Agriculture",
      path: "/crop-health",
      label:
        live.temp != null
          ? `Bijnor ${live.temp}°C${live.cropChecks ? ` · ${live.cropChecks} crop checks` : ""}`
          : "Crop Monitoring",
    },
  ];
  const features = [
    {
      icon: "🗺️",
      title: "Village Map",
      description: "Explore village infrastructure, roads, farms, water resources and important locations.",
      path: "/map",
    },
    {
      icon: "📢",
      title: "Complaints",
      description: "Report and monitor village problems such as roads, water, electricity and sanitation.",
      path: "/complaints",
    },
    {
      icon: "🌱",
      title: "Crop Health",
      description: "Monitor crop conditions and identify possible agricultural risks using AI.",
      path: "/crop-health",
    },
    {
      icon: "💧",
      title: "Water Prediction",
      description: "Monitor water resources and predict possible water shortages.",
      path: "/water-prediction",
    },
    {
      icon: "⚡",
      title: "Electricity",
      description: "Monitor electricity infrastructure and identify possible failure risks.",
      path: "/electricity",
    },
    {
      icon: "🧺",
      title: "Village Marketplace",
      description: "Buy and sell crops, livestock, tools and seeds — right here in the village.",
      path: "/marketplace",
    },
    {
      icon: "📞",
      title: "Important Numbers + Crop Calendar",
      description: "Government helplines, local village numbers and month-wise crop advice.",
      path: "/directory",
    },
    {
      icon: "🔌",
      title: "Power & Water Board",
      description: "Report a power or water outage and see the live status in your area.",
      path: "/outage",
    },
    {
      icon: "🔎",
      title: "Lost & Found",
      description: "Lost or found livestock, documents or a mobile phone — post it for the village.",
      path: "/lost-found",
    },
    {
      icon: "🩸",
      title: "Blood Donor",
      description: "Find a blood donor by blood group when you need one, or register as a donor.",
      path: "/blood-donors",
    },
    {
      icon: "📊",
      title: "Analytics",
      description: "View village statistics, trends, predictions and development insights.",
      path: "/analytics",
    },
  ];

  return (
    <div className="home">

      {/* ================= HERO SECTION ================= */}
      <main>

        <section className="hero">

          <div className="hero-content">

            <div className="hero-badge">
              {t.badge}
            </div>

            <h1>
              {t.heroTitle1}
              <br />
              <span>{t.heroTitle2}</span>
            </h1>

            <p>
              {t.heroText}
            </p>

            <div className="hero-buttons">

              <Link to="/dashboard" className="primary-button">
                {t.exploreDashboard}
              </Link>

              <Link to="/map" className="secondary-button">
                {t.exploreVillage}
              </Link>

            </div>

          </div>


          {/* Hero information card */}
          <div className="hero-card">

            <div className="hero-card-header">
              <span>🌍</span>
              <div>
                <h3>Village Digital Twin</h3>
                <p>Smart monitoring system</p>
              </div>
            </div>

            <div className="hero-stats">

              {twinRows.map((row) => (
                <Link
                  to={row.path}
                  className="hero-stat"
                  key={row.title}
                  aria-label={`${row.title} — ${row.label}. Open page`}
                >
                  <span>{row.icon}</span>
                  <div className="hero-stat-text">
                    <strong>{row.title}</strong>
                    <small>
                      <span className="hero-live-dot" aria-hidden="true" />
                      {row.label}
                    </small>
                  </div>
                  <span className="hero-stat-arrow" aria-hidden="true">→</span>
                </Link>
              ))}

            </div>

          </div>

        </section>


        {/* ================= FEATURE SECTION ================= */}
        <section className="feature-section">

          <div className="section-heading">

            <span className="section-label">
              GRAMVERSE MODULES
            </span>

            <h2>
              Everything You Need for a
              <span> Smart Village</span>
            </h2>

            <p>
              Monitor, analyze and predict important aspects of rural
              infrastructure from one centralized platform.
            </p>

          </div>


          <div className="cards">

            {features.map((feature) => (

              <Link
                to={feature.path}
                className="card-link"
                key={feature.title}
              >

                <div className="card">

                  <div className="card-icon">
                    {feature.icon}
                  </div>

                  <h3>
                    {feature.title}
                  </h3>

                  <p>
                    {feature.description}
                  </p>

                  <span className="card-action">
                    Explore →
                  </span>

                </div>

              </Link>

            ))}

          </div>

        </section>


        {/* ================= HOW IT WORKS ================= */}
        <section className="how-section">

          <div className="section-heading">

            <span className="section-label">
              HOW GRAMVERSE WORKS
            </span>

            <h2>
              From Village Data to
              <span> Smart Decisions</span>
            </h2>

          </div>


          <div className="steps">

            <div className="step">

              <div className="step-number">
                01
              </div>

              <div className="step-icon">
                📡
              </div>

              <h3>
                Collect Data
              </h3>

              <p>
                Collect village information from maps, complaints,
                weather data, infrastructure and other sources.
              </p>

            </div>


            <div className="step">

              <div className="step-number">
                02
              </div>

              <div className="step-icon">
                🧠
              </div>

              <h3>
                Analyze with AI
              </h3>

              <p>
                AI and machine learning models analyze the collected
                data and identify possible risks and patterns.
              </p>

            </div>


            <div className="step">

              <div className="step-number">
                03
              </div>

              <div className="step-icon">
                📊
              </div>

              <h3>
                Visualize
              </h3>

              <p>
                Important information and predictions are displayed
                through maps, charts, statistics and alerts.
              </p>

            </div>


            <div className="step">

              <div className="step-number">
                04
              </div>

              <div className="step-icon">
                🎯
              </div>

              <h3>
                Take Action
              </h3>

              <p>
                Authorities can use these insights to prioritize
                resources and make better development decisions.
              </p>

            </div>

          </div>

        </section>


        {/* ================= SMART FEATURES ================= */}
        <section className="features">

          <div className="feature">

            <div className="feature-icon">
              🤖
            </div>

            <h3>
              AI Powered
            </h3>

            <p>
              Intelligent models help identify and predict village problems.
            </p>

          </div>


          <div className="feature">

            <div className="feature-icon">
              🌍
            </div>

            <h3>
              Smart Village
            </h3>

            <p>
              A virtual representation of the village and its resources.
            </p>

          </div>


          <div className="feature">

            <div className="feature-icon">
              📈
            </div>

            <h3>
              Predictive Analytics
            </h3>

            <p>
              Use historical and current data to identify future risks.
            </p>

          </div>


          <div className="feature">

            <div className="feature-icon">
              🛰️
            </div>

            <h3>
              Real-Time Monitoring
            </h3>

            <p>
              Monitor important village resources from one dashboard.
            </p>

          </div>

        </section>


        {/* ================= CTA ================= */}
        <section className="cta-section">

          <div className="cta-content">

            <span className="section-label">
              START EXPLORING
            </span>

            <h2>
              Build a Smarter Village
              <br />
              with <span>GramVerse</span>
            </h2>

            <p>
              Explore the digital twin, analyze village data and
              discover how AI can support rural development.
            </p>

            <Link to="/dashboard" className="primary-button">
              Open GramVerse Dashboard →
            </Link>

          </div>

        </section>

      </main>


      {/* ================= FOOTER ================= */}
      <footer className="footer">

        <div className="footer-content">

          <div>
            <h3>
              🌿 GramVerse
            </h3>

            <p>
              AI-Powered Digital Twin for Rural Development
            </p>
          </div>


          <div className="footer-links">

            <Link to="/">
              Home
            </Link>

            <Link to="/map">
              Village Map
            </Link>

            <Link to="/complaints">
              Complaints
            </Link>

            <Link to="/dashboard">
              Dashboard
            </Link>

            <Link to="/marketplace">
              Village Marketplace
            </Link>

            <Link to="/directory">
              Important Numbers
            </Link>

            <Link to="/community">
              Community
            </Link>

          </div>

        </div>


        <div className="footer-bottom">
          © 2026 GramVerse | Developed by Priya Bharti
        </div>

      </footer>

    </div>
  );
}

export default Home;