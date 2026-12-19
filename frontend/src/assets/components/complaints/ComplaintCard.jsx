// function ComplaintCard({ complaint }) {
//   return (
//     <div
//       style={{
//         border: "1px solid #ddd",
//         borderRadius: "8px",
//         padding: "15px",
//         marginBottom: "12px",
//       }}
//     >
//       <h3 style={{ margin: "0 0 8px" }}>{complaint.title}</h3>
//       <p style={{ margin: "0 0 8px" }}>{complaint.description}</p>
      {complaint.photo_data && (
        <img src={complaint.photo_data} alt="Complaint photo"
             style={{ maxWidth: "100%", maxHeight: "260px", borderRadius: "8px", marginBottom: "8px" }} />
      )}
//       <div style={{ fontSize: "14px", color: "#555" }}>
//         <span>Category: {complaint.category}</span>
//         {" · "}
//         <span>Status: {complaint.status}</span>
//         {complaint.location && (
//           <>
//             {" · "}
//             <span>Location: {complaint.location}</span>
//           </>
//         )}
//       </div>
//     </div>
//   );
// }

// export default ComplaintCard;
import { useState } from "react";
import { toggleComplaintSupport } from "../../../services/complaintService";

function ComplaintCard({ complaint }) {
  const [count, setCount] = useState(complaint.support_count ?? 0);
  const [mine, setMine] = useState(Boolean(complaint.supported_by_me));
  const [msg, setMsg] = useState("");
  const loggedIn = Boolean(localStorage.getItem("access_token"));

  const support = async () => {
    try {
      const r = await toggleComplaintSupport(complaint.id);
      setCount(r.support_count); setMine(r.supported_by_me); setMsg("");
    } catch (e) {
      setMsg(e.status === 404
        ? "Support feature jald live hoga (backend update pending hai)."
        : e.message || "Support nahi ho paya, dobara try karein.");
    }
  };

  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: "8px",
        padding: "15px",
        marginBottom: "12px",
      }}
    >
      <h3 style={{ margin: "0 0 8px" }}>{complaint.title}</h3>
      <p style={{ margin: "0 0 8px" }}>{complaint.description}</p>
      {complaint.photo_data && (
        <img src={complaint.photo_data} alt="Complaint photo"
             style={{ maxWidth: "100%", maxHeight: "260px", borderRadius: "8px", marginBottom: "8px" }} />
      )}
      <div style={{ fontSize: "14px", color: "#555" }}>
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
            <a href="/map">📍 Map par dekhein</a>
          </>
        )}
        <div style={{ marginTop: "10px" }}>
          <button type="button" onClick={support} disabled={!loggedIn}
                  title={loggedIn ? "" : "Support karne ke liye login karein"}>
            {mine ? "✅ Aapne support kiya" : "✋ Main bhi ye problem face karta/karti hoon"} ({count})
          </button>
          {!loggedIn && <span> Login karke support karein</span>}
          {msg && <p role="alert" style={{ margin: "6px 0" }}>{msg}</p>}
        </div>
        {complaint.status_note && (
          <p style={{ margin: "8px 0 0" }}>Panchayat note: {complaint.status_note}</p>
        )}
      </div>
    </div>
  );
}

export default ComplaintCard;