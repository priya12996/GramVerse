import { useEffect, useState } from "react";
import { get } from "../../services/api";

// Gaon ke roz ke kaam: mausam alert (real Open-Meteo), sarkari yojana
// (official links), mandi bhav (backend key lage tab real, warna saaf status).
// Backend purana ho to mausam seedha Open-Meteo se aata hai — sample nahi.
const FALLBACK_SCHEMES = [
  { name: "PM-KISAN Samman Nidhi", for: "Farmer families", url: "https://pmkisan.gov.in/",
    benefit: "₹6,000 per year (in 3 instalments) directly into the bank account" },
  { name: "Ayushman Bharat (PM-JAY)", for: "Low-income families", url: "https://pmjay.gov.in/",
    benefit: "Free treatment up to ₹5 lakh per year in government/empanelled hospitals" },
  { name: "PM Awas Yojana – Gramin", for: "Families without a permanent house", url: "https://pmayg.nic.in/",
    benefit: "Government assistance to build a permanent house" },
  { name: "PM Ujjwala Yojana", for: "Women (BPL families)", url: "https://www.pmuy.gov.in/",
    benefit: "Free LPG gas connection" },
  { name: "PM Fasal Bima Yojana", for: "Farmers", url: "https://pmfby.gov.in/",
    benefit: "Insurance cover for crop loss at a low premium" },
  { name: "e-Shram Card", for: "Unorganised workers", url: "https://eshram.gov.in/",
    benefit: "Identity card for workers and access to scheme benefits" },
];

function alertsFromDaily(daily) {
  const out = [];
  (daily?.time || []).slice(0, 3).forEach((date, i) => {
    const day = i === 0 ? "Today" : i === 1 ? "Tomorrow" : date;
    const rain = daily.precipitation_sum?.[i];
    const prob = daily.precipitation_probability_max?.[i];
    const tmax = daily.temperature_2m_max?.[i];
    const tmin = daily.temperature_2m_min?.[i];
    const wind = daily.wind_speed_10m_max?.[i];
    if (rain >= 10) out.push(`🌧️ ${day}: heavy rain likely (${Math.round(rain)} mm) — take care with crop/fertiliser work.`);
    else if (prob >= 60) out.push(`🌦️ ${day}: chance of rain ${Math.round(prob)}%.`);
    if (tmax >= 40) out.push(`🥵 ${day}: extreme heat (${Math.round(tmax)}°C) — avoid field work in the afternoon.`);
    if (tmin != null && tmin <= 4) out.push(`🥶 ${day}: severe cold/frost (${Math.round(tmin)}°C) — cover crops and livestock.`);
    if (wind >= 40) out.push(`💨 ${day}: strong wind/storm (${Math.round(wind)} km/h) — stay away from trees.`);
  });
  return out;
}

export default function VillageInfo() {
  const [alerts, setAlerts] = useState(null);
  const [schemes, setSchemes] = useState(FALLBACK_SCHEMES);
  const [mandi, setMandi] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const wx = await get("/village-info/weather-alerts");
        setAlerts(wx.alerts || []);
      } catch {
        try {
          const r = await fetch(
            "https://api.open-meteo.com/v1/forecast?latitude=29.372&longitude=78.135" +
            "&timezone=auto&forecast_days=3&daily=temperature_2m_max,temperature_2m_min," +
            "precipitation_sum,precipitation_probability_max,wind_speed_10m_max");
          const data = await r.json();
          setAlerts(alertsFromDaily(data.daily));
        } catch { setAlerts([]); }
      }
      try {
        const s = await get("/village-info/schemes");
        if (s.schemes?.length) setSchemes(s.schemes);
      } catch { /* fallback list upar hai */ }
      try { setMandi(await get("/village-info/mandi")); }
      catch { setMandi({ status: "pending",
        message: "Mandi prices will go live after the backend update." }); }
    })();
  }, []);

  const cardStyle = { padding: "16px 18px", marginBottom: "12px",
                      boxShadow: "none", background: "var(--gv-surface-muted)" };
  return (
    <section style={{ margin: "24px 0" }}>
      <h2>🌦️ Weather Alert (Bijnor, real forecast)</h2>
      {alerts === null && <p className="gv-muted">Loading weather…</p>}
      {alerts?.length === 0 && <p className="gv-alert">No major weather alerts for the next 3 days ✅</p>}
      {alerts?.map((a, i) => <div key={i} className="gv-alert gv-alert-warning" style={{ marginBottom: "10px" }}>{a}</div>)}

      <h2>🏛️ Government Schemes</h2>
      {schemes.map((s) => (
        <div key={s.name} className="gv-card" style={cardStyle}>
          <strong>{s.name}</strong> — {s.for}
          <p style={{ margin: "6px 0" }}>{s.benefit}</p>
          <a href={s.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, fontSize: "14px" }}>Apply / check status on the official website →</a>
        </div>
      ))}

      <h2>🧺 Mandi Prices</h2>
      {mandi?.status === "success" && mandi.prices.length > 0 ? (
        mandi.prices.slice(0, 15).map((p, i) => (
          <div key={i} className="gv-card" style={cardStyle}>
            <strong>{p.commodity}</strong> ({p.market}) — ₹{p.modal_price}/quintal
            <span> · min ₹{p.min_price}, max ₹{p.max_price} · {p.date}</span>
          </div>
        ))
      ) : (
        <>
          <p className="gv-muted">{mandi?.message || "Loading mandi prices…"}</p>
          {mandi?.setup_steps?.length > 0 && (
            <ol className="gv-muted" style={{ margin: "8px 0 0 20px", fontSize: "14px" }}>
              {mandi.setup_steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
