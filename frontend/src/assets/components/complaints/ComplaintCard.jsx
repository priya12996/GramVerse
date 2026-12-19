import { useState } from "react";
import { toggleComplaintSupport } from "../../../services/complaintService";
import { getComplaintComments, addComplaintComment } from "../../../services/villagerService";

function ComplaintCard({ complaint }) {
  const [count, setCount] = useState(complaint.support_count ?? 0);
  const [mine, setMine] = useState(Boolean(complaint.supported_by_me));
  const [msg, setMsg] = useState("");
  const [comments, setComments] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [commentMsg, setCommentMsg] = useState("");

  const loadComments = async () => {
    try {
      const r = await getComplaintComments(complaint.id);
      setComments(r.comments || []);
      setCommentMsg("");
    } catch (e) {
      setComments([]);
      setCommentMsg(e.status === 404
        ? "The discussion feature will go live after the backend update."
        : "Could not load comments.");
    }
  };

  const sendComment = async () => {
    if (!commentText.trim()) return;
    try {
      await addComplaintComment(complaint.id, commentText.trim());
      setCommentText("");
      loadComments();
    } catch (e) {
      setCommentMsg(e.status === 404
        ? "The discussion feature will go live after the backend update."
        : e.message || "Comment could not be sent, please try again.");
    }
  };
  const loggedIn = Boolean(localStorage.getItem("access_token"));

  const support = async () => {
    try {
      const r = await toggleComplaintSupport(complaint.id);
      setCount(r.support_count); setMine(r.supported_by_me); setMsg("");
    } catch (e) {
      setMsg(e.status === 404
        ? "The support feature will go live soon (backend update pending)."
        : e.message || "Could not add your support, please try again.");
    }
  };

  return (
    <div className="gv-card" style={{ padding: "18px 20px", marginBottom: "14px" }}>
      <h3 style={{ margin: "0 0 8px" }}>{complaint.title}</h3>
      <p style={{ margin: "0 0 8px" }}>{complaint.description}</p>
      {complaint.photo_data && (
        <img src={complaint.photo_data} alt="Complaint photo"
             style={{ maxWidth: "100%", maxHeight: "260px", borderRadius: "8px", marginBottom: "8px" }} />
      )}
      <div style={{ fontSize: "14px", color: "var(--gv-muted)" }}>
        <span>Category: {complaint.category}</span>
        {" · "}
        <span>Status: {complaint.status}</span>
        {complaint.location && (
          <>
            {" · "}
            <span>Location: {complaint.location}</span>
          </>
        )}
        {complaint.latitude != null && complaint.longitude != null && (
          <>
            {" · "}
            <a href="/map">📍 View on map</a>
          </>
        )}
        <div style={{ marginTop: "10px" }}>
          <button type="button" className="gv-btn gv-btn-ghost" style={{ padding: "7px 13px", fontSize: "13.5px" }} onClick={support} disabled={!loggedIn}
                  title={loggedIn ? "" : "Log in to support"}>
            {mine ? "✅ You supported this" : "✋ I face this problem too"} ({count})
          </button>
          {!loggedIn && <span> Log in to support</span>}
          {msg && <p role="alert" style={{ margin: "6px 0" }}>{msg}</p>}
        </div>
        <div style={{ marginTop: "10px" }}>
          {comments === null ? (
            <button type="button" className="gv-btn gv-btn-ghost" style={{ padding: "7px 13px", fontSize: "13.5px" }} onClick={loadComments}>
              💬 View discussion / updates
            </button>
          ) : (
            <div>
              <strong>💬 Discussion</strong>
              {comments.length === 0 && !commentMsg &&
                <p style={{ margin: "6px 0" }}>No comments yet.</p>}
              {comments.map((c) => (
                <p key={c.id} style={{ margin: "6px 0",
                    background: c.is_official ? "#e8f5e9" : "#f7f7f7",
                    padding: "8px", borderRadius: "6px" }}>
                  <strong>{c.author_name || "User"}</strong>
                  {c.is_official ? " 🏛️ (Panchayat)" : ""}: {c.body}
                </p>
              ))}
              {commentMsg && <p role="alert" style={{ margin: "6px 0" }}>{commentMsg}</p>}
              {loggedIn ? (
                <div>
                  <input value={commentText}
                         onChange={(e) => setCommentText(e.target.value)}
                         placeholder="Write your message / update…"
                         className="gv-input" style={{ width: "70%", display: "inline-block", marginRight: "8px", padding: "8px 12px" }} />
                  <button type="button" className="gv-btn gv-btn-primary" style={{ padding: "8px 14px", fontSize: "13.5px" }} onClick={sendComment}>Send</button>
                </div>
              ) : (
                <p style={{ margin: "6px 0" }}>Log in to comment.</p>
              )}
            </div>
          )}
        </div>
        {complaint.status_note && (
          <p style={{ margin: "8px 0 0" }}>Panchayat note: {complaint.status_note}</p>
        )}
      </div>
    </div>
  );
}

export default ComplaintCard;