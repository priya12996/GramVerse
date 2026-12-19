// import { Link } from "react-router-dom";



// export default NotFound;
import { Link } from "react-router-dom";

function NotFound() {
  return (
    <div className="gv-page" style={{ textAlign: "center", paddingTop: "72px" }}>
      <div style={{ fontSize: "56px", marginBottom: "12px" }} aria-hidden="true">🧭</div>
      <h1 className="gv-page-title">404 — Page Not Found</h1>
      <p className="gv-subtitle">This page doesn't exist yet.</p>
      <Link to="/" className="gv-btn gv-btn-primary">Back to Home</Link>
    </div>
  );
}

export default NotFound;