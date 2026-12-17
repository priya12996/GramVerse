import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { loginUser, demoLogin } from "../services/authService";
import { useAuth } from "../hooks/useAuth";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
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

      {message && <p style={{ marginTop: "20px" }}>{message}</p>}
      <p>Don't have an account? <Link to="/register">Register</Link></p>
    </div>
  );
}

export default Login;
