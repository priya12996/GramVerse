import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
    <div style={{ padding: "50px 16px", maxWidth: "440px", margin: "auto" }}>
      <Link to="/">← Back to Home</Link>
      <h1>My Profile</h1>
      <div style={{ border: "1px solid #ddd", borderRadius: "8px", padding: "20px", marginTop: "20px" }}>
        <p><strong>Email:</strong> {user?.email}</p>
        <p><strong>Role:</strong> {user?.role}</p>
        <form onSubmit={save}>
          <label>Naam<br />
            <input required minLength={2} maxLength={100} value={form.name}
              style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
              onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Mobile number<br />
            <input maxLength={20} placeholder="+91 …" value={form.phone}
              style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
              onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label>Mera gaon<br />
            <input maxLength={100} placeholder="e.g. Haldaur" value={form.village}
              style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
              onChange={(e) => setForm({ ...form, village: e.target.value })} /></label>
          <button type="submit">Profile Save Karo</button>
          {msg && <p>{msg}</p>}
        </form>
      </div>
      <button onClick={() => { logout(); navigate("/"); }} style={{ marginTop: "20px" }}>
        Logout
      </button>
    </div>
  );
}
export default Profile;
