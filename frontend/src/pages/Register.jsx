import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { registerUser, verifyOtp } from "../services/authService";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const data = await registerUser(name, email, password);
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
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const data = await verifyOtp(email, otp);
      if (data.status === "success") {
        setMessage("Email verified! Redirecting to login…");
        setTimeout(() => navigate("/login"), 1000);
      } else {
        setMessage(data.message || "OTP verification failed");
      }
    } catch (error) {
      setMessage(error.message || "Unable to connect to backend");
    }
  };

  const inputStyle = { width: "100%", padding: "10px" };

  return (
    <div style={{ padding: "50px", maxWidth: "400px", margin: "auto" }}>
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
              placeholder="Create password" required style={inputStyle} />
          </div>
          <button type="submit">Register</button>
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
          <button type="submit">Verify OTP</button>
        </form>
      )}
      {message && <p style={{ marginTop: "20px" }}>{message}</p>}
      <p>Already have an account? <Link to="/login">Login</Link></p>
    </div>
  );
}

export default Register;
