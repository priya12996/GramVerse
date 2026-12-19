import { useEffect, useState } from "react";
import { getDirectory, getCropCalendar } from "../services/villagerService";

// Important number directory (asal helpline + panchayat ke sthaniya number)
// aur fasal calendar (mahine ke hisaab se bovaai/katai/salah).
// Backend purana ho to helpline ki asal list yahin se dikhti hai —
// number asal hain, sample nahi. Sthaniya number backend update ke baad.
const FALLBACK_HELPLINES = [
  { name: "Emergency (Police/Fire/Ambulance)", phone: "112", note: "Aapat sthiti me sabse pehle" },
  { name: "Ambulance", phone: "108", note: "Muft ambulance seva" },
  { name: "Mahila Helpline", phone: "181", note: "" },
  { name: "Child Helpline", phone: "1098", note: "" },
  { name: "Cyber Fraud Helpline", phone: "1930", note: "Online thagi ho to turant call karein" },
  { name: "Bijli Shikayat", phone: "1912", note: "" },
  { name: "Kisan Call Centre", phone: "1800-180-1551", note: "Fasal ki muft salah" },
  { name: "PM-KISAN Helpline", phone: "155261", note: "" },
  { name: "Pashu Ambulance (UP)", phone: "1962", note: "" },
];
const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

export default function Directory() {
  const [helplines, setHelplines] = useState(FALLBACK_HELPLINES);
  const [local, setLocal] = useState(null);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [calendar, setCalendar] = useState(null);
  const [calMsg, setCalMsg] = useState("");

  useEffect(() => {
    getDirectory()
      .then((r) => {
        if (r.helplines?.length) setHelplines(r.helplines);
        setLocal(r.local || []);
      })
      .catch(() => setLocal([]));
  }, []);

  useEffect(() => {
    setCalendar(null);
    getCropCalendar(month)
      .then((r) => { setCalendar(r); setCalMsg(""); })
      .catch((e) => setCalMsg(e.status === 404
        ? "Fasal calendar backend update ke baad live hoga."
        : "Calendar load nahi ho paya, thodi der baad try karein."));
  }, [month]);

  const numberCard = (n, i) => (
    <div key={`${n.phone}-${i}`} className="gv-card" style={{ padding: "18px 20px" }}>
      <strong style={{ display: "block", fontSize: "16px", color: "var(--gv-heading)" }}>
        {n.name}
      </strong>
      {n.village && <span className="gv-badge" style={{ marginTop: "6px" }}>{n.village}</span>}
      {n.note && (
        <p className="gv-muted" style={{ fontSize: "13.5px", marginTop: "6px" }}>{n.note}</p>
      )}
      <a
        href={`tel:${n.phone}`}
        className="gv-btn gv-btn-ghost"
        style={{ marginTop: "12px", fontSize: "16px", fontWeight: 700 }}
        aria-label={`${n.name} ko call karein: ${n.phone}`}
      >
        📞 {n.phone}
      </a>
    </div>
  );

  const calendarList = (title, items) =>
    items?.length > 0 && (
      <div className="gv-card" style={{ padding: "18px 20px" }}>
        <strong style={{ color: "var(--gv-heading)" }}>{title}</strong>
        <ul style={{ margin: "10px 0 0 18px", lineHeight: 1.7, fontSize: "14.5px" }}>
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </div>
    );

  return (
    <div className="gv-page">
      <h1 className="gv-page-title">📞 Zaroori Number</h1>
      <p className="gv-subtitle">
        Sarkari helpline aur gaon ke sthaniya number — number par tap karke seedha call karein.
      </p>

      <h2 className="gv-section-title" style={{ marginTop: 0 }}>Sarkari Helpline</h2>
      <div className="gv-grid">{helplines.map(numberCard)}</div>

      <h2 className="gv-section-title">Gaon ke Sthaniya Number</h2>
      {local === null && <p className="gv-muted">Load ho raha hai…</p>}
      {local?.length === 0 && (
        <div className="gv-empty">
          Abhi sthaniya number nahi jode gaye hain. Panchayat hospital,
          thana, ration dukaan ke number yahan jodegi.
        </div>
      )}
      {local?.length > 0 && <div className="gv-grid">{local.map(numberCard)}</div>}

      <h2 className="gv-section-title">🌾 Fasal Calendar</h2>
      <div className="gv-card">
        <div className="gv-field" style={{ maxWidth: "280px" }}>
          <label className="gv-label" htmlFor="directory-month">Mahina chunein</label>
          <select
            id="directory-month"
            className="gv-select"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </div>

        {calMsg && <p className="gv-alert gv-alert-warning" role="alert">{calMsg}</p>}
        {!calendar && !calMsg && <p className="gv-muted">Calendar load ho raha hai…</p>}
        {calendar && (
          <>
            <p style={{ marginBottom: "16px" }}>
              <strong>Mausam:</strong>{" "}
              <span className="gv-badge">{calendar.season}</span>
            </p>
            <div className="gv-grid">
              {calendarList("🌱 Is mahine bovaai", calendar.bovaai)}
              {calendarList("✂️ Is mahine katai", calendar.katai)}
              {calendarList("✅ Is mahine ke kaam / salah", calendar.kaam_salah)}
            </div>
            {calendar.note && (
              <p className="gv-muted" style={{ fontSize: "13.5px", marginTop: "16px" }}>
                {calendar.note}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
