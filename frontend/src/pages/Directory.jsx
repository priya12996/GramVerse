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

  const card = { border: "1px solid #ddd", borderRadius: "8px",
                 padding: "12px 14px", marginBottom: "8px" };
  const numberRow = (n, i) => (
    <div key={`${n.phone}-${i}`} style={card}>
      <strong>{n.name}</strong>
      {n.village ? ` · ${n.village}` : ""}
      <div>
        <a href={`tel:${n.phone}`} style={{ fontSize: "18px" }}>📞 {n.phone}</a>
      </div>
      {n.note && <small>{n.note}</small>}
    </div>
  );

  return (
    <div style={{ padding: "24px 16px", maxWidth: "640px", margin: "auto" }}>
      <h1>📞 Important Number</h1>
      <h2>Sarkari Helpline</h2>
      {helplines.map(numberRow)}

      <h2>Gaon ke Sthaniya Number</h2>
      {local === null && <p>Load ho raha hai…</p>}
      {local?.length === 0 &&
        <p>Abhi sthaniya number nahi jode gaye hain. Panchayat hospital,
           thana, ration dukaan ke number yahan jodegi.</p>}
      {local?.map(numberRow)}

      <h1 style={{ marginTop: "36px" }}>🌾 Fasal Calendar</h1>
      <label>
        Mahina chunein:{" "}
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
      </label>
      {calMsg && <p role="alert">{calMsg}</p>}
      {!calendar && !calMsg && <p>Calendar load ho raha hai…</p>}
      {calendar && (
        <div style={{ marginTop: "12px" }}>
          <p><strong>Mausam:</strong> {calendar.season}</p>
          {calendar.bovaai?.length > 0 && (
            <div style={card}>
              <strong>🌱 Is mahine bovaai</strong>
              <ul>{calendar.bovaai.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
          )}
          {calendar.katai?.length > 0 && (
            <div style={card}>
              <strong>✂️ Is mahine katai</strong>
              <ul>{calendar.katai.map((k) => <li key={k}>{k}</li>)}</ul>
            </div>
          )}
          <div style={card}>
            <strong>✅ Is mahine ke kaam / salah</strong>
            <ul>{calendar.kaam_salah?.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <small>{calendar.note}</small>
        </div>
      )}
    </div>
  );
}
