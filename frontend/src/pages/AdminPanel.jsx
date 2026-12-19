import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import {
  getAdminOverview, cleanupTestComplaints, updateAnnouncement,
  updateDirectoryEntry, deleteDirectoryEntry, createDirectoryEntry,
} from "../services/adminService";
import {
  createAnnouncement, deleteAnnouncement,
} from "../services/announcementService";
import { updateComplaintStatus } from "../services/complaintService";

const ADMIN_ROLES = ["admin", "panchayat", "official"];
const STATUSES = ["pending", "in_progress", "resolved", "rejected"];
const statusLabel = (s) => s.replace("_", " ");

export default function AdminPanel() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState("");
  const [notice, setNotice] = useState({ title: "", body: "", category: "notice" });
  const [editingNotice, setEditingNotice] = useState(null);
  const [number, setNumber] = useState({ name: "", category: "other", phone: "", village: "", note: "" });
  const [editingNumber, setEditingNumber] = useState(null);
  const [notes, setNotes] = useState({});

  const isAdmin = ADMIN_ROLES.includes(user?.role);

  const load = useCallback(async () => {
    try {
      setData(await getAdminOverview());
    } catch (err) {
      setMsg(err.status === 404
        ? "The admin panel will go live after the backend update."
        : err.message || "Could not load the admin panel.");
    }
  }, []);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <div className="gv-page gv-page-narrow">
        <h1 className="gv-page-title">🏛️ Panchayat Admin Panel</h1>
        <div className="gv-card">
          <p>
            This panel is only for panchayat/admin accounts. Your account role
            is <span className="gv-badge">{user?.role || "citizen"}</span>.
          </p>
          <p className="gv-muted" style={{ marginTop: "10px" }}>
            For safety, the panchayat role cannot be taken by self-signup —
            the GramVerse owner grants it in the database after verifying the
            panchayat member.
          </p>
        </div>
      </div>
    );
  }

  const act = async (fn, success) => {
    try {
      const r = await fn();
      setMsg(typeof success === "function" ? success(r) : success);
      await load();
    } catch (err) {
      setMsg(err.message || "Something went wrong. Please try again.");
    }
  };

  const saveNotice = (e) => {
    e.preventDefault();
    act(
      () => editingNotice
        ? updateAnnouncement(editingNotice, notice)
        : createAnnouncement(notice),
      editingNotice ? "Notice updated ✅" : "Notice published ✅"
    ).then(() => {
      setNotice({ title: "", body: "", category: "notice" });
      setEditingNotice(null);
    });
  };

  const saveNumber = (e) => {
    e.preventDefault();
    const payload = { ...number, village: number.village || null, note: number.note || null };
    act(
      () => editingNumber
        ? updateDirectoryEntry(editingNumber, payload)
        : createDirectoryEntry(payload),
      editingNumber ? "Local number updated ✅" : "Local number added ✅"
    ).then(() => {
      setNumber({ name: "", category: "other", phone: "", village: "", note: "" });
      setEditingNumber(null);
    });
  };

  const counts = data?.counts || {};
  return (
    <div className="gv-page">
      <h1 className="gv-page-title">🏛️ Panchayat Admin Panel</h1>
      <p className="gv-subtitle">
        Publish notices, update complaint status and manage local numbers —
        all changes go live for villagers immediately.
      </p>
      {msg && <p className="gv-alert gv-alert-info" role="status">{msg}</p>}
      {!data && !msg && <p className="gv-muted">Loading live data…</p>}

      {data && (
        <>
          <div className="gv-grid" style={{ marginBottom: "8px" }}>
            <div className="gv-card"><strong>{counts.complaints ?? "—"}</strong><p className="gv-muted">Total complaints</p></div>
            <div className="gv-card"><strong>{counts.complaints_by_status?.pending ?? 0}</strong><p className="gv-muted">Pending</p></div>
            <div className="gv-card"><strong>{counts.announcements ?? "—"}</strong><p className="gv-muted">Notices published</p></div>
            <div className="gv-card"><strong>{counts.local_numbers ?? "—"}</strong><p className="gv-muted">Local numbers</p></div>
          </div>

          <h2 className="gv-section-title">📢 Publish a Notice</h2>
          <form onSubmit={saveNotice} className="gv-card">
            <div className="gv-field">
              <label className="gv-label">Title</label>
              <input required minLength={3} maxLength={200} className="gv-input"
                value={notice.title}
                onChange={(e) => setNotice({ ...notice, title: e.target.value })}
                placeholder="e.g. Gram Sabha meeting on Sunday" />
            </div>
            <div className="gv-field">
              <label className="gv-label">Details</label>
              <textarea required minLength={3} maxLength={2000} rows={3} className="gv-input"
                value={notice.body}
                onChange={(e) => setNotice({ ...notice, body: e.target.value })} />
            </div>
            <div className="gv-field">
              <label className="gv-label">Category</label>
              <select className="gv-input" value={notice.category}
                onChange={(e) => setNotice({ ...notice, category: e.target.value })}>
                <option value="notice">Notice</option>
                <option value="scheme">Government scheme</option>
                <option value="event">Event</option>
                <option value="alert">Alert</option>
              </select>
            </div>
            <button type="submit" className="gv-btn gv-btn-primary">
              {editingNotice ? "Save Notice" : "Publish Notice"}
            </button>
            {editingNotice && (
              <button type="button" className="gv-btn gv-btn-ghost" style={{ marginLeft: "10px" }}
                onClick={() => { setEditingNotice(null); setNotice({ title: "", body: "", category: "notice" }); }}>
                Cancel edit
              </button>
            )}
          </form>
          {data.announcements.map((a) => (
            <div key={a.id} className="gv-card" style={{ marginTop: "14px", padding: "18px 20px" }}>
              <strong>{a.title}</strong> <span className="gv-badge">{a.category}</span>
              <p className="gv-muted" style={{ margin: "6px 0" }}>{a.body}</p>
              <button type="button" className="gv-btn gv-btn-ghost"
                onClick={() => { setEditingNotice(a.id); setNotice({ title: a.title, body: a.body, category: a.category }); }}>
                Edit
              </button>
              <button type="button" className="gv-btn gv-btn-ghost" style={{ marginLeft: "10px", color: "var(--gv-danger)" }}
                onClick={() => act(() => deleteAnnouncement(a.id), "Notice deleted")}>
                Delete
              </button>
            </div>
          ))}

          <h2 className="gv-section-title">🚨 Complaint Status</h2>
          {data.complaints.length === 0 && (
            <div className="gv-empty">No complaints yet. Real complaints filed by villagers will appear here.</div>
          )}
          {data.complaints.map((c) => (
            <div key={c.id} className="gv-card" style={{ marginTop: "14px", padding: "18px 20px" }}>
              {c.has_photo && <span className="gv-badge">📷 Photo attached</span>}{" "}
              <strong>{c.title}</strong>
              <p className="gv-muted" style={{ margin: "6px 0" }}>
                {c.category} · {c.location || "Location not given"} · current: {statusLabel(c.status)}
              </p>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                <select className="gv-input" style={{ width: "auto" }} defaultValue={c.status}
                  id={`status-${c.id}`} aria-label={`Status for ${c.title}`}>
                  {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                </select>
                <input className="gv-input" style={{ flex: "1 1 220px" }} maxLength={500}
                  placeholder="Note for the citizen (optional)"
                  value={notes[c.id] || ""}
                  onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} />
                <button type="button" className="gv-btn gv-btn-primary"
                  onClick={() => act(
                    () => updateComplaintStatus(
                      c.id, document.getElementById(`status-${c.id}`).value, notes[c.id]),
                    "Complaint status updated ✅")}>
                  Update
                </button>
              </div>
            </div>
          ))}

          <h2 className="gv-section-title">📞 Local Numbers</h2>
          <form onSubmit={saveNumber} className="gv-card">
            <div className="gv-field">
              <label className="gv-label">Name</label>
              <input required minLength={2} maxLength={150} className="gv-input"
                value={number.name} placeholder="e.g. Primary Health Centre, Haldaur"
                onChange={(e) => setNumber({ ...number, name: e.target.value })} />
            </div>
            <div className="gv-field">
              <label className="gv-label">Phone</label>
              <input required maxLength={20} className="gv-input" value={number.phone}
                placeholder="e.g. 9412000000"
                onChange={(e) => setNumber({ ...number, phone: e.target.value })} />
            </div>
            <div className="gv-field">
              <label className="gv-label">Category</label>
              <select className="gv-input" value={number.category}
                onChange={(e) => setNumber({ ...number, category: e.target.value })}>
                {["hospital", "police", "panchayat", "school", "ration", "bank", "other"]
                  .map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="gv-field">
              <label className="gv-label">Village (optional)</label>
              <input maxLength={100} className="gv-input" value={number.village}
                onChange={(e) => setNumber({ ...number, village: e.target.value })} />
            </div>
            <div className="gv-field">
              <label className="gv-label">Note (optional)</label>
              <input maxLength={255} className="gv-input" value={number.note}
                onChange={(e) => setNumber({ ...number, note: e.target.value })} />
            </div>
            <button type="submit" className="gv-btn gv-btn-primary">
              {editingNumber ? "Save Number" : "Add Local Number"}
            </button>
            {editingNumber && (
              <button type="button" className="gv-btn gv-btn-ghost" style={{ marginLeft: "10px" }}
                onClick={() => { setEditingNumber(null); setNumber({ name: "", category: "other", phone: "", village: "", note: "" }); }}>
                Cancel edit
              </button>
            )}
          </form>
          {data.local_numbers.map((n) => (
            <div key={n.id} className="gv-card" style={{ marginTop: "14px", padding: "18px 20px" }}>
              <strong>{n.name}</strong> — {n.phone}
              <p className="gv-muted" style={{ margin: "6px 0" }}>
                {n.category}{n.village ? ` · ${n.village}` : ""}{n.note ? ` · ${n.note}` : ""}
              </p>
              <button type="button" className="gv-btn gv-btn-ghost"
                onClick={() => { setEditingNumber(n.id); setNumber({ name: n.name, category: n.category, phone: n.phone, village: n.village || "", note: n.note || "" }); }}>
                Edit
              </button>
              <button type="button" className="gv-btn gv-btn-ghost" style={{ marginLeft: "10px", color: "var(--gv-danger)" }}
                onClick={() => act(() => deleteDirectoryEntry(n.id), "Local number deleted")}>
                Delete
              </button>
            </div>
          ))}

          <h2 className="gv-section-title">🧹 Test Data Cleanup</h2>
          <div className="gv-card">
            <p className="gv-muted" style={{ marginBottom: "14px" }}>
              Removes only explicit test/E2E complaints and the old seeded
              sample complaints. Real complaints filed by villagers are
              never deleted.
            </p>
            <button type="button" className="gv-btn gv-btn-ghost"
              onClick={() => act(cleanupTestComplaints,
                (r) => `Cleanup done: ${r.removed_count} test complaint(s) removed.`)}>
              Clean Test Complaints
            </button>
          </div>
        </>
      )}
    </div>
  );
}
