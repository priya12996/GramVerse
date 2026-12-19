import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { getMyProfile, updateMyProfile, getSmsOtpStatus, requestSmsOtp, verifySmsOtp } from "../services/authService";

function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || "", phone: "", village: "" });
  const [msg, setMsg] = useState("");
  const [sms, setSms] = useState(null);
  const [smsOtp, setSmsOtp] = useState("");
  const [smsMsg, setSmsMsg] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem("access_token")) return;
    getMyProfile()
      .then((p) => {
        setForm({ name: p.name || "", phone: p.phone || "", village: p.village || "" });
        setPhoneVerified(Boolean(p.phone_verified));
      })
      .catch(() => setMsg("Could not load your profile from the backend (a backend update may be pending)."));
  }, []);

  useEffect(() => {
    getSmsOtpStatus().then(setSms).catch(() => setSms({
      configured: false,
      message: "Mobile OTP will be available after the backend update and SMS provider setup.",
    }));
  }, []);

  const sendSmsOtp = async () => {
    try {
      const r = await requestSmsOtp(form.phone);
      setSmsMsg(r.message || "OTP sent to your mobile number.");
    } catch (err) {
      setSmsMsg(err.message || "Could not send the SMS OTP.");
    }
  };

  const confirmSmsOtp = async () => {
    try {
      await verifySmsOtp(smsOtp);
      setPhoneVerified(true);
      setSmsMsg("Mobile number verified ✅");
    } catch (err) {
      setSmsMsg(err.message || "Could not verify the OTP.");
    }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      const p = await updateMyProfile(form);
      const updated = { ...user, name: p.name, phone: p.phone, village: p.village };
      localStorage.setItem("user", JSON.stringify(updated));
      setUser(updated);
      setMsg("Profile saved ✅");
    } catch (err) {
      setMsg(err.status === 404
        ? "Profile editing will go live soon (backend update pending)."
        : err.message || "Could not save.");
    }
  };

  return (
    <div className="gv-page gv-page-narrow" style={{ maxWidth: "560px" }}>
      <h1 className="gv-page-title">👤 My Profile</h1>
      <p className="gv-subtitle">View and update your information.</p>
      <div className="gv-card">
        <p style={{ marginBottom: "8px" }}><strong>Email:</strong> {user?.email}</p>
        <p style={{ marginBottom: "20px" }}>
          <strong>Role:</strong>{" "}
          <span className="gv-badge">{user?.role}</span>
        </p>
        <form onSubmit={save}>
          <div className="gv-field">
            <label className="gv-label">Name</label>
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
            <label className="gv-label">My village</label>
            <input maxLength={100} placeholder="e.g. Haldaur" value={form.village}
              className="gv-input"
              onChange={(e) => setForm({ ...form, village: e.target.value })} />
          </div>
          <button type="submit" className="gv-btn gv-btn-primary" style={{ width: "100%" }}>Save Profile</button>
          {msg && <p className="gv-alert gv-alert-info" style={{ marginTop: "16px", marginBottom: 0 }}>{msg}</p>}
        </form>
      </div>
      <div className="gv-card" style={{ marginTop: "20px" }}>
        <h2 style={{ fontSize: "20px", marginBottom: "8px" }}>📱 Mobile OTP Verification</h2>
        {phoneVerified ? (
          <p className="gv-alert gv-alert-info" style={{ marginBottom: 0 }}>
            Your mobile number is verified ✅
          </p>
        ) : sms && !sms.configured ? (
          <p className="gv-muted" style={{ marginBottom: 0 }}>{sms.message}</p>
        ) : (
          <>
            <p className="gv-muted">
              Verify the mobile number above with an SMS OTP.
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "12px" }}>
              <button type="button" className="gv-btn gv-btn-ghost" onClick={sendSmsOtp}
                disabled={!form.phone}>
                Send SMS OTP
              </button>
              <input className="gv-input" style={{ width: "160px" }} inputMode="numeric"
                maxLength={6} placeholder="6-digit OTP" value={smsOtp}
                onChange={(e) => setSmsOtp(e.target.value.replace(/\D/g, ""))} />
              <button type="button" className="gv-btn gv-btn-primary" onClick={confirmSmsOtp}
                disabled={smsOtp.length !== 6}>
                Verify
              </button>
            </div>
          </>
        )}
        {smsMsg && <p className="gv-alert gv-alert-info" style={{ marginTop: "14px", marginBottom: 0 }}>{smsMsg}</p>}
      </div>
      <button className="gv-btn gv-btn-ghost" onClick={() => { logout(); navigate("/"); }} style={{ marginTop: "20px" }}>
        Logout
      </button>
    </div>
  );
}
export default Profile;
