import { useEffect, useState } from "react";
import { getDirectory, getCropCalendar } from "../services/villagerService";

// Important number directory (asal helpline + panchayat ke sthaniya number)
// aur fasal calendar (mahine ke hisaab se bovaai/katai/salah).
// Backend purana ho to helpline ki asal list yahin se dikhti hai —
// number asal hain, sample nahi. Sthaniya number backend update ke baad.
const FALLBACK_HELPLINES = [
  { name: "Emergency (Police/Fire/Ambulance)", phone: "112", note: "Call this first in any emergency" },
  { name: "Ambulance", phone: "108", note: "Free ambulance service" },
  { name: "Women Helpline", phone: "181", note: "" },
  { name: "Child Helpline", phone: "1098", note: "" },
  { name: "Cyber Fraud Helpline", phone: "1930", note: "Call immediately if you face online fraud" },
  { name: "Electricity Complaint", phone: "1912", note: "" },
  { name: "Farmer Call Centre", phone: "1800-180-1551", note: "Free crop advice" },
  { name: "PM-KISAN Helpline", phone: "155261", note: "" },
  { name: "Animal Ambulance (UP)", phone: "1962", note: "" },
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
        ? "The crop calendar will go live after the backend update."
        : "Could not load the calendar, please try again in a little while."));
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
        aria-label={`Call ${n.name}: ${n.phone}`}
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
      <h1 className="gv-page-title">📞 Important Numbers</h1>
      <p className="gv-subtitle">
        Government helplines and local village numbers — tap a number to call directly.
      </p>

      <h2 className="gv-section-title" style={{ marginTop: 0 }}>Government Helplines</h2>
      <div className="gv-grid">{helplines.map(numberCard)}</div>

      <h2 className="gv-section-title">Local Village Numbers</h2>
      {local === null && <p className="gv-muted">Loading…</p>}
      {local?.length === 0 && (
        <div className="gv-empty">
          No local numbers have been added yet. The panchayat will add numbers
          for the hospital, police station and ration shop here.
        </div>
      )}
      {local?.length > 0 && <div className="gv-grid">{local.map(numberCard)}</div>}

      <h2 className="gv-section-title">🌾 Crop Calendar</h2>
      <div className="gv-card">
        <div className="gv-field" style={{ maxWidth: "280px" }}>
          <label className="gv-label" htmlFor="directory-month">Select month</label>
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
        {!calendar && !calMsg && <p className="gv-muted">Loading calendar…</p>}
        {calendar && (
          <>
            <p style={{ marginBottom: "16px" }}>
              <strong>Season:</strong>{" "}
              <span className="gv-badge">{calendar.season}</span>
            </p>
            <div className="gv-grid">
              {calendarList("🌱 Sowing this month", calendar.bovaai)}
              {calendarList("✂️ Harvesting this month", calendar.katai)}
              {calendarList("✅ Tasks / advice for this month", calendar.kaam_salah)}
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
