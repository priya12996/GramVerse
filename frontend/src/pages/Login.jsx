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
    <div className="gv-auth-wrap">
     <div className="gv-auth-card">
      <h1>🌿 GramVerse Login</h1>
      <p className="gv-subtitle" style={{ marginBottom: "20px" }}>
        Apne account se login karke dashboard kholein.
      </p>
      <form onSubmit={handleLogin}>
        <div className="gv-field">
          <label className="gv-label">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email" required autoComplete="email" className="gv-input" />
        </div>
        <div className="gv-field">
          <label className="gv-label">Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password" required autoComplete="current-password" className="gv-input" />
        </div>
        <button type="submit" className="gv-btn gv-btn-primary" disabled={busy}>{busy ? "Please wait… (server may be waking up)" : "Login"}</button>
      </form>

      <div style={{ marginTop: "24px", padding: "16px", border: "1.5px dashed var(--gv-border-strong)", borderRadius: "var(--gv-radius)", background: "var(--gv-surface-muted)" }}>
        <strong>Recruiter demo</strong>
        <p className="gv-muted" style={{ margin: "8px 0 12px", fontSize: "14px" }}>
          No signup needed — explore with the seeded demo account
          (demo@example.com). Works even while the backend deploy is pending — you get a labelled local demo session.
        </p>
        <button type="button" className="gv-btn gv-btn-ghost" onClick={handleDemoLogin} disabled={busy}>{busy ? "Please wait…" : "Login as demo user"}</button>
      </div>

      <p style={{ marginTop: "16px" }}>
        <button type="button" className="gv-btn gv-btn-ghost" onClick={() => setShowReset(!showReset)}>
          Password bhool gaye?
        </button>
      </p>
      {showReset && (
        <div style={{ padding: "16px", border: "1px solid var(--gv-border)", borderRadius: "var(--gv-radius)", background: "var(--gv-surface-muted)" }}>
          <p>Upar wale email par reset OTP bhejenge.</p>
          <button type="button" className="gv-btn gv-btn-ghost" style={{ marginTop: "10px" }} disabled={busy || !email} onClick={async () => {
            setBusy(true);
            try { const d = await forgotPassword(email);
              setMessage(d.demo_otp ? `Demo OTP: ${d.demo_otp}` : d.message);
            } catch (e) { setMessage(e.message); } finally { setBusy(false); }
          }}>OTP bhejo</button>
          <div style={{ marginTop: "12px" }}>
            <input placeholder="6-digit OTP" value={resetOtp}
              onChange={(e) => setResetOtp(e.target.value)} className="gv-input" style={{ marginBottom: "8px" }} />
            <input type="password" placeholder="Naya password (min 8)" value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)} className="gv-input" style={{ marginBottom: "8px" }} />
            <button type="button" className="gv-btn gv-btn-primary" disabled={busy} onClick={async () => {
              setBusy(true);
              try { const d = await resetPassword(email, resetOtp, newPassword);
                setMessage(d.message); if (d.status === "success") setShowReset(false);
              } catch (e) { setMessage(e.message); } finally { setBusy(false); }
            }}>Password reset karo</button>
          </div>
        </div>
      )}

      {message && <p className="gv-alert gv-alert-info" style={{ marginTop: "20px" }}>{message}</p>}
      <p className="gv-muted" style={{ marginTop: "18px", textAlign: "center", fontSize: "14.5px" }}>
        Don't have an account? <Link to="/register"><strong>Register</strong></Link>
      </p>
     </div>
    </div>
  );
}

export default Login;
