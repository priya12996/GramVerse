import { useEffect, useState } from "react";
import { get } from "../../services/api";

// Gaon ke roz ke kaam: mausam alert (real Open-Meteo), sarkari yojana
// (official links), mandi bhav (backend key lage tab real, warna saaf status).
// Backend purana ho to mausam seedha Open-Meteo se aata hai — sample nahi.
const FALLBACK_SCHEMES = [
  { name: "PM-KISAN Samman Nidhi", for: "Kisan parivar", url: "https://pmkisan.gov.in/",
    benefit: "Saal me ₹6,000 (3 kishton me) seedha bank khate me" },
  { name: "Ayushman Bharat (PM-JAY)", for: "Garib parivar", url: "https://pmjay.gov.in/",
    benefit: "Saal me ₹5 lakh tak muft ilaaj" },
  { name: "PM Awas Yojana – Gramin", for: "Kachcha ghar wale parivar", url: "https://pmayg.nic.in/",
    benefit: "Pakka ghar banane ke liye sarkari sahayta" },
  { name: "PM Ujjwala Yojana", for: "Mahilaen (BPL parivar)", url: "https://www.pmuy.gov.in/",
    benefit: "Muft LPG gas connection" },
  { name: "PM Fasal Bima Yojana", for: "Kisan", url: "https://pmfby.gov.in/",
    benefit: "Fasal nuksan par beema suraksha" },
  { name: "e-Shram Card", for: "Asangathit mazdoor", url: "https://eshram.gov.in/",
    benefit: "Mazdooron ke liye pehchan card aur yojanaon ka labh" },
];

function alertsFromDaily(daily) {
  const out = [];
  (daily?.time || []).slice(0, 3).forEach((date, i) => {
    const day = i === 0 ? "Aaj" : i === 1 ? "Kal" : date;
    const rain = daily.precipitation_sum?.[i];
    const prob = daily.precipitation_probability_max?.[i];
    const tmax = daily.temperature_2m_max?.[i];
    const tmin = daily.temperature_2m_min?.[i];
    const wind = daily.wind_speed_10m_max?.[i];
    if (rain >= 10) out.push(`🌧️ ${day} tez barish ki sambhavna (${Math.round(rain)} mm) — fasal/khaad ka kaam sambhal kar karein.`);
    else if (prob >= 60) out.push(`🌦️ ${day} barish ki sambhavna ${Math.round(prob)}% hai.`);
    if (tmax >= 40) out.push(`🥵 ${day} bahut garmi (${Math.round(tmax)}°C) — dopahar me khet ka kaam taal dein.`);
    if (tmin != null && tmin <= 4) out.push(`🥶 ${day} kadake ki thand/pala (${Math.round(tmin)}°C) — fasal aur pashuon ko dhak kar rakhein.`);
    if (wind >= 40) out.push(`💨 ${day} tez hawa/aandhi (${Math.round(wind)} km/h) — pedon se door rahein.`);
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
        message: "Mandi bhav backend update ke baad live hoga." }); }
    })();
  }, []);

  const cardStyle = { padding: "16px 18px", marginBottom: "12px",
                      boxShadow: "none", background: "var(--gv-surface-muted)" };
  return (
    <section style={{ margin: "24px 0" }}>
      <h2>🌦️ Mausam Alert (Bijnor, real forecast)</h2>
      {alerts === null && <p className="gv-muted">Mausam load ho raha hai…</p>}
      {alerts?.length === 0 && <p className="gv-alert">Agle 3 din koi khaas mausam alert nahi hai ✅</p>}
      {alerts?.map((a, i) => <div key={i} className="gv-alert gv-alert-warning" style={{ marginBottom: "10px" }}>{a}</div>)}

      <h2>🏛️ Sarkari Yojana Jankari</h2>
      {schemes.map((s) => (
        <div key={s.name} className="gv-card" style={cardStyle}>
          <strong>{s.name}</strong> — {s.for}
          <p style={{ margin: "6px 0" }}>{s.benefit}</p>
          <a href={s.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, fontSize: "14px" }}>Official website par apply/status dekhein →</a>
        </div>
      ))}

      <h2>🧺 Mandi Bhav</h2>
      {mandi?.status === "success" && mandi.prices.length > 0 ? (
        mandi.prices.slice(0, 15).map((p, i) => (
          <div key={i} className="gv-card" style={cardStyle}>
            <strong>{p.commodity}</strong> ({p.market}) — ₹{p.modal_price}/quintal
            <span> · min ₹{p.min_price}, max ₹{p.max_price} · {p.date}</span>
          </div>
        ))
      ) : (
        <p className="gv-muted">{mandi?.message || "Mandi bhav load ho raha hai…"}</p>
      )}
    </section>
  );
}
