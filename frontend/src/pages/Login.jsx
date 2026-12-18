import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { loginUser, demoLogin, forgotPassword, resetPassword } from "../services/authService";
import { useAuth } from "../hooks/useAuth";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const data = await loginUser(email, password);
      if (data.status === "success") {
        login(data.user, data.access_token);
        setMessage("Login Successful!");
        navigate("/dashboard");
      } else {
        setMessage(data.message || "Invalid email or password");
      }
    } catch (error) {
      setMessage(error.message || "Unable to connect to backend");
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setMessage("");
    setBusy(true);
    try {
      const data = await demoLogin();
      if (data.status === "success") {
        login(data.user, data.access_token);
        navigate("/dashboard");
      } else {
        setMessage(data.message || "Demo login is not available");
      }
    } catch (error) {
      setMessage(error.message || "Unable to connect to backend");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: "24px 16px", maxWidth: "400px", margin: "auto" }}>
      <h1>GramVerse Login</h1>
      <form onSubmit={handleLogin}>
        <div style={{ marginBottom: "15px" }}>
          <label>Email</label>
          <br />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email" required autoComplete="email" style={{ width: "100%", padding: "10px" }} />
        </div>
        <div style={{ marginBottom: "15px" }}>
          <label>Password</label>
          <br />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password" required autoComplete="current-password" style={{ width: "100%", padding: "10px" }} />
        </div>
        <button type="submit" disabled={busy}>{busy ? "Please wait… (server may be waking up)" : "Login"}</button>
      </form>

      <div style={{ marginTop: "24px", padding: "16px", border: "1px dashed #888", borderRadius: "8px" }}>
        <strong>Recruiter demo</strong>
        <p style={{ margin: "8px 0" }}>
          No signup needed — explore with the seeded demo account
          (demo@example.com). Works even while the backend deploy is pending — you get a labelled local demo session.
        </p>
        <button type="button" onClick={handleDemoLogin} disabled={busy}>{busy ? "Please wait…" : "Login as demo user"}</button>
      </div>

      <p style={{ marginTop: "16px" }}>
        <button type="button" onClick={() => setShowReset(!showReset)}>
          Password bhool gaye?
        </button>
      </p>
      {showReset && (
        <div style={{ padding: "16px", border: "1px solid #ddd", borderRadius: "8px" }}>
          <p>Upar wale email par reset OTP bhejenge.</p>
          <button type="button" disabled={busy || !email} onClick={async () => {
            setBusy(true);
            try { const d = await forgotPassword(email);
              setMessage(d.demo_otp ? `Demo OTP: ${d.demo_otp}` : d.message);
            } catch (e) { setMessage(e.message); } finally { setBusy(false); }
          }}>OTP bhejo</button>
          <div style={{ marginTop: "12px" }}>
            <input placeholder="6-digit OTP" value={resetOtp}
              onChange={(e) => setResetOtp(e.target.value)} style={{ width: "100%", padding: "10px", marginBottom: "8px" }} />
            <input type="password" placeholder="Naya password (min 8)" value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)} style={{ width: "100%", padding: "10px", marginBottom: "8px" }} />
            <button type="button" disabled={busy} onClick={async () => {
              setBusy(true);
              try { const d = await resetPassword(email, resetOtp, newPassword);
                setMessage(d.message); if (d.status === "success") setShowReset(false);
              } catch (e) { setMessage(e.message); } finally { setBusy(false); }
            }}>Password reset karo</button>
          </div>
        </div>
      )}

      {message && <p style={{ marginTop: "20px" }}>{message}</p>}
      <p>Don't have an account? <Link to="/register">Register</Link></p>
    </div>
  );
}

export default Login;
