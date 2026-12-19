import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getOutages, createOutageReport, resolveOutageReport,
  deleteOutageReport, featureError, isLoggedIn, timeAgoHindi,
} from "../services/villager2Service";

// Bijli-Paani Outage Board: gaon wale report karte hain ki bijli/paani
// gayi hai. List area-wise recent (24h) reports + count dikhati hai;
// 24h se purani reports alag "purani" hisse me. Report karne wala ya
// panchayat/admin "theek ho gaya" mark karta hai. Nakli data nahi —
// backend purana ho to saaf message.
const TYPES = [
  ["", "Sab"], ["bijli", "💡 Bijli"], ["paani", "💧 Paani"],
];
const TYPE_LABEL = { bijli: "💡 Bijli gayi hai", paani: "💧 Paani nahi aa raha" };

export default function OutageBoard() {
  const [data, setData] = useState(null); // {reports, expired, summary}
  const [type, setType] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    outage_type: "bijli", village: "", area: "", note: "",
  });
  const loggedIn = isLoggedIn();

  const load = async (t = type) => {
    try {
      const r = await getOutages(t || undefined);
      setData(r);
      setMsg("");
    } catch (e) {
      setData({ reports: [], expired: [], summary: null });
      setMsg(featureError(e,
        "Report load nahi ho payi — server jaag raha hoga, thodi der baad try karein."));
    }
  };

  useEffect(() => { load(""); }, []); // eslint-disable-line

  const submit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    try {
      await createOutageReport({
        outage_type: form.outage_type,
        village: form.village.trim(),
        area: form.area.trim() || null,
        note: form.note.trim() || null,
      });
      setMsg("✅ Aapki report lag gayi. Dhanyavaad!");
      setForm({ ...form, area: "", note: "" });
      load();
    } catch (e) {
      setMsg(featureError(e, "Report nahi lagi, dobara try karein."));
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, id, doneMsg) => {
    try { await fn(id); setMsg(doneMsg); load(); }
    catch (e) { setMsg(featureError(e, "Nahi ho paya, dobara try karein.")); }
  };

  const summary = data?.summary;

  return (
    <div className="gv-page">
      <h1 className="gv-section-title">💡💧 Bijli-Paani Outage Board</h1>
      <p>
        Gaon me bijli gayi hai ya paani nahi aa raha? Yahan report karein —
        sabko pata chalega ki kis area me kitni report hain. Bijli shikayat
        ke liye <a href="tel:1912">1912</a> par bhi call karein.
      </p>

      {msg && <p role="alert" className="gv-alert">{msg}</p>}

      {summary && (
        <div className="gv-card">
          <strong>Abhi ki sthiti (pichhle 24 ghante):</strong>{" "}
          <span className="gv-badge">Kul report: {summary.active_recent}</span>{" "}
          <span className="gv-badge">💡 Bijli: {summary.bijli}</span>{" "}
          <span className="gv-badge">💧 Paani: {summary.paani}</span>
          {summary.by_area?.length > 0 && (
            <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.2rem" }}>
              {summary.by_area.map((a) => (
                <li key={`${a.village}-${a.area || ""}`}>
                  {a.village}{a.area ? ` — ${a.area}` : ""}:{" "}
                  <strong>{a.count} report</strong>
                  {a.bijli ? ` (bijli ${a.bijli}` : ""}
                  {a.bijli && a.paani ? ", " : ""}
                  {a.paani ? `paani ${a.paani}` : ""}
                  {a.bijli || a.paani ? ")" : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "1rem 0" }}>
        {TYPES.map(([value, label]) => (
          <button key={value} type="button"
                  className={type === value ? "gv-btn gv-btn-primary" : "gv-btn gv-btn-ghost"}
                  onClick={() => { setType(value); load(value); }}>
            {label}
          </button>
        ))}
      </div>

      {data === null && <p className="gv-empty">Report load ho rahi hain…</p>}
      {data?.reports?.length === 0 && !msg && (
        <p className="gv-empty">
          Abhi koi taaza report nahi hai — sab theek lag raha hai! 🎉
        </p>
      )}

      <div className="gv-grid">
        {data?.reports?.map((r) => (
          <div key={r.id} className="gv-card">
            <span className="gv-badge">{TYPE_LABEL[r.outage_type] || r.outage_type}</span>
            <h3 style={{ margin: "0.5rem 0 0.25rem" }}>
              {r.village}{r.area ? ` — ${r.area}` : ""}
            </h3>
            {r.note && <p style={{ margin: "0.25rem 0" }}>{r.note}</p>}
            <p style={{ margin: "0.25rem 0" }}>
              {r.author_name ? `${r.author_name} ne ` : ""}
              {timeAgoHindi(r.created_at)} report ki
            </p>
            {r.can_resolve && (
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button type="button" className="gv-btn gv-btn-primary"
                        onClick={() => act(resolveOutageReport, r.id,
                          "✅ Theek ho gaya mark kar diya.")}>
                  Theek ho gaya
                </button>
                {r.mine && (
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(deleteOutageReport, r.id,
                            "Report hata di gayi.")}>
                    Report hatayein
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {data?.expired?.length > 0 && (
        <>
          <h2 className="gv-section-title">Purani report (24 ghante se zyada)</h2>
          <p>Ye report purani hain — ho sakta hai samasya theek ho gayi ho.
             Report karne wala ya panchayat inhe band kar sakta hai.</p>
          <div className="gv-grid">
            {data.expired.map((r) => (
              <div key={r.id} className="gv-card">
                <span className="gv-badge">⏰ Purani</span>{" "}
                <span className="gv-badge">{TYPE_LABEL[r.outage_type] || r.outage_type}</span>
                <h3 style={{ margin: "0.5rem 0 0.25rem" }}>
                  {r.village}{r.area ? ` — ${r.area}` : ""}
                </h3>
                {r.note && <p style={{ margin: "0.25rem 0" }}>{r.note}</p>}
                <p style={{ margin: "0.25rem 0" }}>{timeAgoHindi(r.created_at)} report ki gayi thi</p>
                {r.can_resolve && (
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(resolveOutageReport, r.id,
                            "✅ Theek ho gaya mark kar diya.")}>
                    Theek ho gaya
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <section className="gv-card" style={{ marginTop: "1.5rem" }}>
        <h2 className="gv-section-title">Report karein</h2>
        {!loggedIn ? (
          <p className="gv-empty">
            Report karne ke liye pehle <Link to="/login">login karein</Link>.
          </p>
        ) : (
          <form onSubmit={submit}>
            <select className="gv-select" value={form.outage_type}
                    onChange={(e) => setForm({ ...form, outage_type: e.target.value })}>
              <option value="bijli">💡 Bijli gayi hai</option>
              <option value="paani">💧 Paani nahi aa raha</option>
            </select>
            <input className="gv-input" required placeholder="Apna gaon"
                   value={form.village}
                   onChange={(e) => setForm({ ...form, village: e.target.value })} />
            <input className="gv-input" placeholder="Area / mohalla / ward (chaaho to)"
                   value={form.area}
                   onChange={(e) => setForm({ ...form, area: e.target.value })} />
            <textarea className="gv-textarea" rows={3}
                      placeholder="Aur jankari (kab se gayi hai, transformer me awaaz...)"
                      value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <button type="submit" className="gv-btn gv-btn-primary" disabled={busy}>
              {busy ? "Report bhej rahe hain…" : "Report karein"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
