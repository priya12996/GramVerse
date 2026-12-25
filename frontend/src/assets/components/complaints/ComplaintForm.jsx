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
import { useEffect, useRef, useState } from "react";
import { loadComplaintModel, predictCategory } from "../../../ml/complaintModel";

const CATEGORY_LABELS = { road: "Road", water: "Water", electricity: "Electricity", sanitation: "Sanitation", other: "Other" };

function ComplaintForm({ onSubmit }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("road");
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState(null);
  const [locMsg, setLocMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [photoMsg, setPhotoMsg] = useState("");

  // Photo ko browser me hi chhota (max 1024px, JPEG) karke bhejte hain,
  // taaki slow network par bhi complaint ja sake.
  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setPhotoMsg("Please choose a photo/image file only."); return; }
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
      if (dataUrl.length > 440000) { setPhotoMsg("The photo is too large, please try a smaller photo."); return; }
      setPhoto(dataUrl); setPhotoMsg("📷 Photo attached.");
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setPhotoMsg("Could not read the photo, please try another one.");
    img.src = URL.createObjectURL(file);
  };
  const [submitError, setSubmitError] = useState("");
  const [suggestion, setSuggestion] = useState(null);
  const modelRef = useRef(null);

  // ML category suggestion (TF-IDF + MLP, runs in browser). Only a
  // suggestion chip - the user's own category choice always wins.
  useEffect(() => {
    const text = `${title} ${description}`.trim();
    if (text.length < 8) { setSuggestion(null); return; }
    const timer = setTimeout(async () => {
      try {
        if (!modelRef.current) modelRef.current = await loadComplaintModel();
        const pred = predictCategory(modelRef.current, text);
        setSuggestion(pred && pred.confidence >= 0.5 ? pred : null);
      } catch { setSuggestion(null); }
    }, 400);
    return () => clearTimeout(timer);
  }, [title, description]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      // Wait for the parent/backend result. The typed text is cleared
      // ONLY after a successful submit — if it fails, everything the
      // user wrote stays in the form so they can simply retry.
      await onSubmit({ title, description, category, location,
        latitude: coords?.latitude ?? null, longitude: coords?.longitude ?? null,
        photo_data: photo });
      setTitle("");
      setDescription("");
      setLocation("");
      setPhoto(null); setPhotoMsg("");
    } catch {
      setSubmitError(
        "The complaint could not be submitted — your text is safe here, please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="gv-card" style={{ marginBottom: "28px" }}>
      <div className="gv-field">
        <label className="gv-label">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={200}
          placeholder="e.g. Hand pump not working"
          className="gv-input"
        />
      </div>

      <div className="gv-field">
        <label className="gv-label">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={3}
          maxLength={2000}
          placeholder="Describe the problem in detail"
          rows={3}
          className="gv-textarea"
        />
      </div>

      <div className="gv-field">
        <label className="gv-label">Category</label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="gv-select"
        >
          <option value="road">Road</option>
          <option value="water">Water</option>
          <option value="electricity">Electricity</option>
          <option value="sanitation">Sanitation</option>
          <option value="other">Other</option>
        </select>
        {suggestion && suggestion.category !== category && (
          <button type="button" className="gv-btn gv-btn-ghost" style={{ marginTop: "8px" }}
            onClick={() => setCategory(suggestion.category)}>
            Suggested: {CATEGORY_LABELS[suggestion.category]} ({Math.round(suggestion.confidence * 100)}%) — tap to use
          </button>
        )}
      </div>

      <div className="gv-field">
        <label className="gv-label">Location</label>
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="gv-input"
        />
      </div>

      {submitError && (
        <p className="gv-alert gv-alert-error" role="alert">
          {submitError}
        </p>
      )}

      <div className="gv-field">
        <button type="button" onClick={() => {
          if (!navigator.geolocation) { setLocMsg("Location is not available on this device."); return; }
          setLocMsg("Getting your location…");
          navigator.geolocation.getCurrentPosition(
            (pos) => { setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
                       setLocMsg("📍 Location added — the complaint will show on the map."); },
            () => setLocMsg("Could not get your location — you can still submit the complaint without it."),
            { timeout: 10000 });
        }} className="gv-btn gv-btn-ghost">📍 Add my location (for the map)</button>
        {locMsg && <p style={{ margin: "6px 0" }}>{locMsg}</p>}
      </div>

      <div className="gv-field">
        <label className="gv-label">Photo (optional) — attach a photo of the problem</label>
        <input type="file" accept="image/*" onChange={handlePhoto} />
        {photoMsg && <p style={{ margin: "6px 0" }}>{photoMsg}</p>}
        {photo && <img src={photo} alt="Complaint photo preview" style={{ maxWidth: "220px", borderRadius: "8px" }} />}
      </div>

      <button type="submit" className="gv-btn gv-btn-primary" disabled={submitting}>
        {submitting ? "Submitting…" : "Submit Complaint"}
      </button>
    </form>
  );
}

export default ComplaintForm;