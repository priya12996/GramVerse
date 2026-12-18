// import { useState } from "react";

// function ComplaintForm({ onSubmit }) {
//   const [title, setTitle] = useState("");
//   const [description, setDescription] = useState("");
//   const [category, setCategory] = useState("road");
//   const [location, setLocation] = useState("");

//   const handleSubmit = (e) => {
//     e.preventDefault();
//     onSubmit({ title, description, category, location });
//     setTitle("");
//     setDescription("");
//     setLocation("");
//   };

//   return (
//     <form onSubmit={handleSubmit} style={{ marginBottom: "30px" }}>
//       <div style={{ marginBottom: "12px" }}>
//         <label>Title</label>
//         <br />
//         <input
//           type="text"
//           value={title}
//           onChange={(e) => setTitle(e.target.value)}
//           required
//           style={{ width: "100%", padding: "8px" }}
//         />
//       </div>

//       <div style={{ marginBottom: "12px" }}>
//         <label>Description</label>
//         <br />
//         <textarea
//           value={description}
//           onChange={(e) => setDescription(e.target.value)}
//           required
//           rows={3}
//           style={{ width: "100%", padding: "8px" }}
//         />
//       </div>

//       <div style={{ marginBottom: "12px" }}>
//         <label>Category</label>
//         <br />
//         <select
//           value={category}
//           onChange={(e) => setCategory(e.target.value)}
//           style={{ width: "100%", padding: "8px" }}
//         >
//           <option value="road">Road</option>
//           <option value="water">Water</option>
//           <option value="electricity">Electricity</option>
//           <option value="sanitation">Sanitation</option>
//           <option value="other">Other</option>
//         </select>
//       </div>

//       <div style={{ marginBottom: "12px" }}>
//         <label>Location</label>
//         <br />
//         <input
//           type="text"
//           value={location}
//           onChange={(e) => setLocation(e.target.value)}
//           style={{ width: "100%", padding: "8px" }}
//         />
//       </div>

//       <button type="submit">Submit Complaint</button>
//   );
// }

// export default ComplaintForm;
import { useState } from "react";

function ComplaintForm({ onSubmit }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("road");
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState(null);
  const [locMsg, setLocMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      // Wait for the parent/backend result. The typed text is cleared
      // ONLY after a successful submit — if it fails, everything the
      // user wrote stays in the form so they can simply retry.
      await onSubmit({ title, description, category, location,
        latitude: coords?.latitude ?? null, longitude: coords?.longitude ?? null });
      setTitle("");
      setDescription("");
      setLocation("");
    } catch {
      setSubmitError(
        "Complaint submit nahi ho payi — aapka likha text yahi safe hai, dobara try karein."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginBottom: "30px" }}>
      <div style={{ marginBottom: "12px" }}>
        <label>Title</label>
        <br />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={200}
          placeholder="e.g. Hand pump not working"
          style={{ width: "100%", padding: "8px" }}
        />
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label>Description</label>
        <br />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={3}
          maxLength={2000}
          placeholder="Problem detail me likhiye"
          rows={3}
          style={{ width: "100%", padding: "8px" }}
        />
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label>Category</label>
        <br />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          style={{ width: "100%", padding: "8px" }}
        >
          <option value="road">Road</option>
          <option value="water">Water</option>
          <option value="electricity">Electricity</option>
          <option value="sanitation">Sanitation</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label>Location</label>
        <br />
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          style={{ width: "100%", padding: "8px" }}
        />
      </div>

      {submitError && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          {submitError}
        </p>
      )}

      <div style={{ marginBottom: "12px" }}>
        <button type="button" onClick={() => {
          if (!navigator.geolocation) { setLocMsg("Is device par location available nahi hai."); return; }
          setLocMsg("Location le rahe hain…");
          navigator.geolocation.getCurrentPosition(
            (pos) => { setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
                       setLocMsg("📍 Location mil gayi — complaint map par dikhegi."); },
            () => setLocMsg("Location nahi mili — bina location ke bhi complaint bhej sakte hain."),
            { timeout: 10000 });
        }}>📍 Meri location lagao (map ke liye)</button>
        {locMsg && <p style={{ margin: "6px 0" }}>{locMsg}</p>}
      </div>

      <button type="submit" disabled={submitting}>
        {submitting ? "Submitting…" : "Submit Complaint"}
      </button>
    </form>
  );
}

export default ComplaintForm;