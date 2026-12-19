import { useState, useEffect } from "react";
import { getComplaints, createComplaint, getMyComplaints } from "../services/complaintService";
import ComplaintForm from "../assets/components/complaints/ComplaintForm";
import ComplaintCard from "../assets/components/complaints/ComplaintCard";

function Complaints() {
  const [complaints, setComplaints] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [backendDown, setBackendDown] = useState(false);
  const [mine, setMine] = useState(null);

  const loadComplaints = async () => {
    setLoading(true);
    try {
      const data = await getComplaints();
      setComplaints(data);
      setBackendDown(false);
    } catch (error) {
      console.error(error);
      setBackendDown(true);
      setMessage(
        "Backend unreachable (demo mode): complaints cannot be loaded or saved right now."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
    if (localStorage.getItem("access_token")) {
      getMyComplaints().then(setMine).catch(() => setMine(null));
    }
  }, []);

  const handleSubmit = async (formData) => {
    try {
      await createComplaint(formData);
      setMessage("Complaint submitted!");
      loadComplaints();
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Failed to submit complaint.");
      // Rethrow so ComplaintForm knows the submit failed and keeps
      // the user's typed text instead of clearing the form.
      throw error;
    }
  };

  return (
    <div className="gv-page gv-page-narrow">
      <h1 className="gv-page-title">📢 Shikayat / Complaints</h1>
      <p className="gv-subtitle">
        Gaon ki problem — sadak, paani, bijli, safai — yahan darj karein aur status dekhein.
      </p>

      <ComplaintForm onSubmit={handleSubmit} />

      {loading && <p className="gv-muted">Loading complaints… (first load can take a while if the server is waking up)</p>}
      {!loading && backendDown && (
        <p className="gv-alert gv-alert-warning" role="alert">{message}</p>
      )}
      {!loading && !backendDown && message && <p className="gv-alert">{message}</p>}
      {!loading && !backendDown && complaints.length === 0 && (
        <div className="gv-empty">
          No complaints yet — pehli complaint aap upar wale form se darj kar sakte hain.
        </div>
      )}

      {mine && mine.length > 0 && (
        <>
          <h2 className="gv-section-title">Meri complaints — status</h2>
          {mine.map((c) => (
            <ComplaintCard key={`mine-${c.id}`} complaint={c} />
          ))}
          <h2 className="gv-section-title">Sab complaints</h2>
        </>
      )}
      {complaints.map((c) => (
        <ComplaintCard key={c.id} complaint={c} />
      ))}
    </div>
  );
}

export default Complaints;
