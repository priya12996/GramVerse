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

  const inputStyle = { width: "100%", padding: "10px" };

  return (
    <div style={{ padding: "24px 16px", maxWidth: "400px", margin: "auto" }}>
      <h1>GramVerse Registration</h1>
      {!awaitingOtp ? (
        <form onSubmit={handleRegister}>
          <div style={{ marginBottom: "15px" }}>
            <label>Name</label><br />
            <input type="text" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name" required style={inputStyle} />
          </div>
          <div style={{ marginBottom: "15px" }}>
            <label>Email</label><br />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email" required style={inputStyle} />
          </div>
          <div style={{ marginBottom: "15px" }}>
            <label>Password</label><br />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Create password (min 8 characters)" required minLength={8} autoComplete="new-password" style={inputStyle} />
          </div>
          <button type="submit" disabled={busy}>{busy ? "Please wait… (server may be waking up)" : "Register & get OTP on email"}</button>
          <p style={{ fontSize: "14px", color: "#555" }}>OTP aapke email par aayega aur 10 minute valid rahega.</p>
        </form>
      ) : (
        <form onSubmit={handleVerify}>
          <div style={{ marginBottom: "15px" }}>
            <label>Email OTP</label><br />
            <input type="text" inputMode="numeric" value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter 6-digit OTP" required style={inputStyle} />
          </div>
          {demoOtp && (
            <p style={{ padding: "10px", border: "1px dashed #888", borderRadius: "8px" }}>
              Demo OTP: <strong>{demoOtp}</strong> (shown only because SMTP is not configured)
            </p>
          )}
          <button type="submit" disabled={busy}>{busy ? "Please wait…" : "Verify OTP"}</button>
          <p style={{ fontSize: "14px", color: "#555" }}>OTP 10 minute me expire ho jata hai. Nahi aaya?</p>
          <button type="button" onClick={handleResend} disabled={busy}>Resend OTP</button>
        </form>
      )}
      {message && <p style={{ marginTop: "20px" }}>{message}</p>}
      <p>Already have an account? <Link to="/login">Login</Link></p>
    </div>
  );
}

export default Register;
