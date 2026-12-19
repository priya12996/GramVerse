import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { registerUser, verifyOtp, resendOtp } from "../services/authService";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage("");
    if (name.trim().length < 2) { setMessage("Please enter your full name."); return; }
    if (password.length < 8) { setMessage("Password must be at least 8 characters."); return; }
    setBusy(true);
    try {
      const data = await registerUser(name.trim(), email.trim(), password);
      if (data.status === "success") {
        setAwaitingOtp(true);
        if (data.demo_mode && data.demo_otp) {
          setDemoOtp(data.demo_otp);
          setOtp(data.demo_otp);
          setMessage("Demo mode (SMTP not configured): your demo OTP is shown below.");
        } else {
          setMessage("Registration successful. Enter the OTP sent to your email.");
        }
      } else {
        setMessage(data.message || "Registration failed");
      }
    } catch (error) {
      setMessage(error.message || "Unable to connect to backend");
    } finally { setBusy(false); }
  };

  const handleResend = async () => {
    setMessage(""); setBusy(true);
    try {
      const data = await resendOtp(email.trim());
      if (data.demo_mode && data.demo_otp) {
        setDemoOtp(data.demo_otp); setOtp(data.demo_otp);
        setMessage("Demo mode (SMTP not configured): new demo OTP shown below.");
      } else {
        setMessage(data.message || "A new OTP has been sent to your email.");
      }
    } catch (error) {
      setMessage(error.message || "Could not resend OTP. Please wait a minute and try again.");
    } finally { setBusy(false); }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setMessage("");
    if (!/^\d{6}$/.test(otp.trim())) { setMessage("Enter the 6-digit OTP."); return; }
    setBusy(true);
    try {
      const data = await verifyOtp(email.trim(), otp.trim());
      if (data.status === "success") {
        setMessage("Email verified! Redirecting to login…");
        setTimeout(() => navigate("/login"), 1000);
      } else {
        setMessage(data.message || "OTP verification failed");
      }
    } catch (error) {
      setMessage(error.message || "Unable to connect to backend");
    } finally { setBusy(false); }
  };

  return (
    <div className="gv-auth-wrap">
     <div className="gv-auth-card">
      <h1>🌿 GramVerse Registration</h1>
      <p className="gv-subtitle" style={{ marginBottom: "20px" }}>
        Create a new account — an OTP will be sent to your email.
      </p>
      {!awaitingOtp ? (
        <form onSubmit={handleRegister}>
          <div className="gv-field">
            <label className="gv-label">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name" required className="gv-input" />
          </div>
          <div className="gv-field">
            <label className="gv-label">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email" required className="gv-input" />
          </div>
          <div className="gv-field">
            <label className="gv-label">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Create password (min 8 characters)" required minLength={8} autoComplete="new-password" className="gv-input" />
          </div>
          <button type="submit" className="gv-btn gv-btn-primary" disabled={busy}>{busy ? "Please wait… (server may be waking up)" : "Register & get OTP on email"}</button>
          <p style={{ fontSize: "14px", color: "#555" }}>The OTP will be sent to your email and will be valid for 10 minutes.</p>
        </form>
      ) : (
        <form onSubmit={handleVerify}>
          <div className="gv-field">
            <label className="gv-label">Email OTP</label>
            <input type="text" inputMode="numeric" value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter 6-digit OTP" required className="gv-input" />
          </div>
          {demoOtp && (
            <p className="gv-alert gv-alert-warning">
              Demo OTP: <strong>{demoOtp}</strong> (shown only because SMTP is not configured)
            </p>
          )}
          <button type="submit" className="gv-btn gv-btn-primary" disabled={busy}>{busy ? "Please wait…" : "Verify OTP"}</button>
          <p style={{ fontSize: "14px", color: "#555" }}>The OTP expires in 10 minutes. Didn't receive it?</p>
          <button type="button" className="gv-btn gv-btn-ghost" onClick={handleResend} disabled={busy}>Resend OTP</button>
        </form>
      )}
      {message && <p className="gv-alert gv-alert-info" style={{ marginTop: "20px" }}>{message}</p>}
      <p className="gv-muted" style={{ marginTop: "18px", textAlign: "center", fontSize: "14.5px" }}>
        Already have an account? <Link to="/login"><strong>Login</strong></Link>
      </p>
     </div>
    </div>
  );
}

export default Register;
