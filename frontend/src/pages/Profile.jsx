import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { getMyProfile, updateMyProfile } from "../services/authService";

function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || "", phone: "", village: "" });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("access_token")) return;
    getMyProfile()
      .then((p) => setForm({ name: p.name || "", phone: p.phone || "", village: p.village || "" }))
      .catch(() => setMsg("Profile backend se load nahi hui (backend update pending ho sakta hai)."));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const p = await updateMyProfile(form);
      const updated = { ...user, name: p.name, phone: p.phone, village: p.village };
      localStorage.setItem("user", JSON.stringify(updated));
      setUser(updated);
      setMsg("Profile save ho gayi ✅");
    } catch (err) {
      setMsg(err.status === 404
        ? "Profile edit jald live hoga (backend update pending hai)."
        : err.message || "Save nahi ho paya.");
    }
  };

  return (
    <div className="gv-page gv-page-narrow" style={{ maxWidth: "560px" }}>
      <h1 className="gv-page-title">👤 My Profile</h1>
      <p className="gv-subtitle">Apni jankari dekhein aur update karein.</p>
      <div className="gv-card">
        <p style={{ marginBottom: "8px" }}><strong>Email:</strong> {user?.email}</p>
        <p style={{ marginBottom: "20px" }}>
          <strong>Role:</strong>{" "}
          <span className="gv-badge">{user?.role}</span>
        </p>
        <form onSubmit={save}>
          <div className="gv-field">
            <label className="gv-label">Naam</label>
            <input required minLength={2} maxLength={100} value={form.name}
              className="gv-input"
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="gv-field">
            <label className="gv-label">Mobile number</label>
            <input maxLength={20} placeholder="+91 …" value={form.phone}
              className="gv-input"
              onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="gv-field">
            <label className="gv-label">Mera gaon</label>
            <input maxLength={100} placeholder="e.g. Haldaur" value={form.village}
              className="gv-input"
              onChange={(e) => setForm({ ...form, village: e.target.value })} />
          </div>
          <button type="submit" className="gv-btn gv-btn-primary" style={{ width: "100%" }}>Profile Save Karo</button>
          {msg && <p className="gv-alert gv-alert-info" style={{ marginTop: "16px", marginBottom: 0 }}>{msg}</p>}
        </form>
      </div>
      <button className="gv-btn gv-btn-ghost" onClick={() => { logout(); navigate("/"); }} style={{ marginTop: "20px" }}>
        Logout
      </button>
    </div>
  );
}
export default Profile;
