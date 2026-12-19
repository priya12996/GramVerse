import { useEffect, useState } from "react";
import {
  getAnnouncements, createAnnouncement, deleteAnnouncement,
} from "../../services/announcementService";

// Backend se real announcements. Backend purana ho (endpoint na ho) ya
// unreachable ho to sample notices saaf "Sample" label ke saath dikhte hain.
const SAMPLE = [
  { id: "s1", title: "Water Supply Maintenance", category: "notice", sample: true,
    body: "Water supply will remain unavailable from 10:00 AM to 2:00 PM due to tank maintenance." },
  { id: "s2", title: "Gram Sabha Meeting", category: "notice", sample: true,
    body: "A Gram Sabha meeting will be held at the Panchayat office. All villagers are invited." },
  { id: "s3", title: "Free Health Check-up Camp", category: "event", sample: true,
    body: "A free health check-up camp will be organized at the Primary Health Centre." },
];
const LABELS = { notice: "📢 Notice", scheme: "🏛️ Yojana/Scheme",
                 event: "📅 Event", alert: "⚠️ Alert" };

export default function AnnouncementBoard() {
  const [items, setItems] = useState(null); // null = loading
  const [real, setReal] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", category: "notice" });
  const [msg, setMsg] = useState("");
  const user = (() => { try { return JSON.parse(localStorage.getItem("user")); } catch { return null; } })();
  const canPost = ["admin", "panchayat", "official"].includes(user?.role);

  const load = async () => {
    try {
      const data = await getAnnouncements();
      setItems(data); setReal(true);
    } catch {
      setItems(SAMPLE); setReal(false);
    }
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await createAnnouncement(form);
      setForm({ title: "", body: "", category: "notice" });
      setMsg("Announcement publish ho gaya ✅"); load();
    } catch (err) {
      setMsg(err.status === 404
        ? "Backend update pending hai — announcement abhi publish nahi ho sakta."
        : err.message || "Publish nahi ho paya.");
    }
  };

  return (
    <section style={{ margin: "24px 0" }}>
      <h2>📢 Village Announcements / Gaon ki suchna</h2>
      {!real && items && (
        <p className="gv-alert gv-alert-warning" role="note">📢 <strong>Sample announcements:</strong> backend se real
          suchna abhi load nahi hui, isliye neeche sample notices dikh rahe hain.</p>
      )}
      {real && items.length === 0 && (
        <div className="gv-empty">Abhi koi announcement nahi hai. Panchayat yahan notice, yojana ki
           jankari aur event dalegi.</div>
      )}
      {(items || []).map((a) => (
        <article key={a.id} className="gv-card" style={{ padding: "16px 18px", marginBottom: "12px", boxShadow: "none", background: "var(--gv-surface-muted)" }}>
          <strong>{a.title}</strong>{" "}
          <span className="gv-badge">{LABELS[a.category] || a.category}</span>
          {a.sample && <span className="gv-badge gv-badge-warning" style={{ marginLeft: "6px" }}>Sample</span>}
          <p style={{ margin: "6px 0" }}>{a.body}</p>
          {a.author_name && <small>— {a.author_name}</small>}
          {real && canPost && (
            <button type="button" className="gv-btn gv-btn-ghost" style={{ marginLeft: "10px", padding: "5px 11px", fontSize: "13px", color: "var(--gv-danger)", borderColor: "var(--gv-danger-border)" }}
              onClick={async () => { await deleteAnnouncement(a.id); load(); }}>
              Delete
            </button>
          )}
        </article>
      ))}
      {canPost && (
        <form onSubmit={submit} style={{ marginTop: "16px" }}>
          <h3>Naya announcement (panchayat/admin)</h3>
          <input required minLength={3} maxLength={200} placeholder="Title"
            value={form.title} className="gv-input" style={{ marginBottom: "10px" }}
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <textarea required minLength={3} maxLength={2000} rows={3}
            placeholder="Suchna detail me likhiye (yojana, date, jagah…)"
            value={form.body} className="gv-textarea" style={{ marginBottom: "10px" }}
            onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <select value={form.category} className="gv-select" style={{ width: "auto", display: "inline-block", marginRight: "10px", verticalAlign: "middle" }}
            onChange={(e) => setForm({ ...form, category: e.target.value })}>
            <option value="notice">Notice</option>
            <option value="scheme">Yojana / Scheme</option>
            <option value="event">Event</option>
            <option value="alert">Alert</option>
          </select>
          <button type="submit" className="gv-btn gv-btn-primary" style={{ verticalAlign: "middle" }}>Publish Announcement</button>
          {msg && <p className="gv-alert gv-alert-info" style={{ marginTop: "14px" }}>{msg}</p>}
        </form>
      )}
    </section>
  );
}
