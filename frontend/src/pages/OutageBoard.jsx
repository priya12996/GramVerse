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
  ["", "All"], ["bijli", "💡 Electricity"], ["paani", "💧 Water"],
];
const TYPE_LABEL = { bijli: "💡 Power outage", paani: "💧 No water supply" };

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
        "Could not load reports — the server may be waking up, please try again in a little while."));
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
      setMsg("✅ Your report has been posted. Thank you!");
      setForm({ ...form, area: "", note: "" });
      load();
    } catch (e) {
      setMsg(featureError(e, "Report could not be posted, please try again."));
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, id, doneMsg) => {
    try { await fn(id); setMsg(doneMsg); load(); }
    catch (e) { setMsg(featureError(e, "Something went wrong, please try again.")); }
  };

  const summary = data?.summary;

  return (
    <div className="gv-page">
      <h1 className="gv-section-title">💡💧 Power &amp; Water Outage Board</h1>
      <p>
        Is there a power cut or water shortage in your village? Report it here —
        everyone can see how many reports there are in each area. For electricity
        complaints, also call <a href="tel:1912">1912</a>.
      </p>

      {msg && <p role="alert" className="gv-alert">{msg}</p>}

      {summary && (
        <div className="gv-card">
          <strong>Current status (last 24 hours):</strong>{" "}
          <span className="gv-badge">Total reports: {summary.active_recent}</span>{" "}
          <span className="gv-badge">💡 Electricity: {summary.bijli}</span>{" "}
          <span className="gv-badge">💧 Water: {summary.paani}</span>
          {summary.by_area?.length > 0 && (
            <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.2rem" }}>
              {summary.by_area.map((a) => (
                <li key={`${a.village}-${a.area || ""}`}>
                  {a.village}{a.area ? ` — ${a.area}` : ""}:{" "}
                  <strong>{a.count} report{a.count === 1 ? "" : "s"}</strong>
                  {a.bijli ? ` (electricity ${a.bijli}` : ""}
                  {a.bijli && a.paani ? ", " : ""}
                  {a.paani ? `water ${a.paani}` : ""}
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

      {data === null && <p className="gv-empty">Loading reports…</p>}
      {data?.reports?.length === 0 && !msg && (
        <p className="gv-empty">
          No recent reports — everything looks fine! 🎉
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
              Reported {timeAgoHindi(r.created_at)}
              {r.author_name ? ` by ${r.author_name}` : ""}
            </p>
            {r.can_resolve && (
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button type="button" className="gv-btn gv-btn-primary"
                        onClick={() => act(resolveOutageReport, r.id,
                          "✅ Marked as fixed.")}>
                  Fixed
                </button>
                {r.mine && (
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(deleteOutageReport, r.id,
                            "Report removed.")}>
                    Remove report
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {data?.expired?.length > 0 && (
        <>
          <h2 className="gv-section-title">Older reports (more than 24 hours)</h2>
          <p>These reports are old — the problem may already be fixed.
             The person who reported it or the panchayat can close them.</p>
          <div className="gv-grid">
            {data.expired.map((r) => (
              <div key={r.id} className="gv-card">
                <span className="gv-badge">⏰ Old</span>{" "}
                <span className="gv-badge">{TYPE_LABEL[r.outage_type] || r.outage_type}</span>
                <h3 style={{ margin: "0.5rem 0 0.25rem" }}>
                  {r.village}{r.area ? ` — ${r.area}` : ""}
                </h3>
                {r.note && <p style={{ margin: "0.25rem 0" }}>{r.note}</p>}
                <p style={{ margin: "0.25rem 0" }}>Reported {timeAgoHindi(r.created_at)}</p>
                {r.can_resolve && (
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(resolveOutageReport, r.id,
                            "✅ Marked as fixed.")}>
                    Fixed
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <section className="gv-card" style={{ marginTop: "1.5rem" }}>
        <h2 className="gv-section-title">Report an outage</h2>
        {!loggedIn ? (
          <p className="gv-empty">
            Please <Link to="/login">log in</Link> first to report an outage.
          </p>
        ) : (
          <form onSubmit={submit}>
            <select className="gv-select" value={form.outage_type}
                    onChange={(e) => setForm({ ...form, outage_type: e.target.value })}>
              <option value="bijli">💡 Power outage</option>
              <option value="paani">💧 No water supply</option>
            </select>
            <input className="gv-input" required placeholder="Your village"
                   value={form.village}
                   onChange={(e) => setForm({ ...form, village: e.target.value })} />
            <input className="gv-input" placeholder="Area / locality / ward (optional)"
                   value={form.area}
                   onChange={(e) => setForm({ ...form, area: e.target.value })} />
            <textarea className="gv-textarea" rows={3}
                      placeholder="More details (since when, any sound from the transformer...)"
                      value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <button type="submit" className="gv-btn gv-btn-primary" disabled={busy}>
              {busy ? "Sending report…" : "Report outage"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
