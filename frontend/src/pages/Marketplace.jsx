import { useEffect, useState } from "react";
import {
  getMarketplace, createMarketplacePost,
  markMarketplaceSold, deleteMarketplacePost,
} from "../services/villagerService";

// Gaon ka bazaar: fasal, pashu, auzaar, beej bechna-kharidna.
// Post backend DB me real save hoti hai; sirf post karne wala sold/delete
// kar sakta hai. Backend purana ho to saaf message, nakli post nahi.
const CATEGORIES = [
  ["", "Sab"], ["fasal", "🌾 Fasal"], ["pashu", "🐄 Pashu"],
  ["auzaar", "🚜 Auzaar/Machine"], ["beej", "🌱 Beej/Khaad"], ["other", "📦 Anya"],
];
const CAT_LABEL = Object.fromEntries(CATEGORIES);

export default function Marketplace() {
  const [posts, setPosts] = useState(null);
  const [category, setCategory] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    post_type: "sell", title: "", category: "fasal", price: "",
    unit: "quintal", quantity: "", village: "", phone: "", description: "",
  });
  const loggedIn = Boolean(localStorage.getItem("access_token"));

  const load = async (cat = category) => {
    try {
      const r = await getMarketplace(cat || undefined);
      setPosts(r.posts || []);
      setMsg("");
    } catch (e) {
      setPosts([]);
      setMsg(e.status === 404
        ? "Marketplace backend update ke baad live hoga."
        : "Post load nahi ho paye — server jaag raha hoga, thodi der baad try karein.");
    }
  };

  useEffect(() => { load(""); }, []); // eslint-disable-line

  const submit = async (ev) => {
    ev.preventDefault();
    try {
      await createMarketplacePost({
        ...form,
        price: form.price === "" ? null : Number(form.price),
      });
      setMsg("✅ Aapki post lag gayi!");
      setForm({ ...form, title: "", price: "", quantity: "", description: "" });
      load();
    } catch (e) {
      setMsg(e.status === 404
        ? "Marketplace backend update ke baad live hoga."
        : e.message || "Post nahi lagi, dobara try karein.");
    }
  };

  const act = async (fn, id, doneMsg) => {
    try { await fn(id); setMsg(doneMsg); load(); }
    catch (e) { setMsg(e.message || "Nahi ho paya."); }
  };

  const card = { border: "1px solid #ddd", borderRadius: "8px",
                 padding: "14px", marginBottom: "10px" };
  const input = { display: "block", width: "100%", padding: "8px",
                  marginBottom: "8px", boxSizing: "border-box" };

  return (
    <div style={{ padding: "24px 16px", maxWidth: "640px", margin: "auto" }}>
      <h1>🧺 Gaon Bazaar (Bechna-Kharidna)</h1>
      <p>Fasal, pashu, auzaar, beej — gaon me hi sauda karein.
         Sauda se pehle cheez dekh kar daam pakka karein.</p>

      <div style={{ marginBottom: "12px" }}>
        {CATEGORIES.map(([value, label]) => (
          <button key={value} type="button"
                  onClick={() => { setCategory(value); load(value); }}
                  style={{ marginRight: "6px", marginBottom: "6px",
                           fontWeight: category === value ? "bold" : "normal" }}>
            {label}
          </button>
        ))}
      </div>

      {msg && <p role="alert">{msg}</p>}
      {posts === null && <p>Post load ho rahe hain…</p>}
      {posts?.length === 0 && !msg &&
        <p>Abhi koi post nahi hai — pehli post aap lagayein!</p>}
      {posts?.map((p) => (
        <div key={p.id} style={card}>
          <strong>{p.post_type === "sell" ? "🟢 Bechna hai" : "🔵 Kharidna hai"}</strong>
          {" · "}{CAT_LABEL[p.category] || p.category}
          <h3 style={{ margin: "6px 0" }}>{p.title}</h3>
          {p.price != null &&
            <p style={{ margin: "4px 0" }}>💰 ₹{p.price}{p.unit ? ` / ${p.unit}` : ""}
              {p.quantity ? ` · Matra: ${p.quantity}` : ""}</p>}
          {p.description && <p style={{ margin: "4px 0" }}>{p.description}</p>}
          <p style={{ margin: "4px 0", color: "#555" }}>
            {p.author_name}{p.village ? ` · ${p.village}` : ""} ·{" "}
            <a href={`tel:${p.phone}`}>📞 {p.phone}</a>
          </p>
          {p.mine && (
            <div>
              <button type="button"
                      onClick={() => act(markMarketplaceSold, p.id, "✅ Sold mark ho gaya.")}>
                Bik gaya / Kaam ho gaya
              </button>{" "}
              <button type="button"
                      onClick={() => act(deleteMarketplacePost, p.id, "Post hata di gayi.")}>
                Post hatayein
              </button>
            </div>
          )}
        </div>
      ))}

      <h2>Apni post lagayein</h2>
      {!loggedIn && <p>Post lagane ke liye pehle login karein.</p>}
      <form onSubmit={submit}>
        <select style={input} value={form.post_type} disabled={!loggedIn}
                onChange={(e) => setForm({ ...form, post_type: e.target.value })}>
          <option value="sell">Bechna hai</option>
          <option value="buy">Kharidna hai</option>
        </select>
        <input style={input} required disabled={!loggedIn}
               placeholder="Kya bechna/kharidna hai? (jaise: Gehu 20 quintal)"
               value={form.title}
               onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select style={input} value={form.category} disabled={!loggedIn}
                onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.slice(1).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input style={input} type="number" min="0" disabled={!loggedIn}
               placeholder="Daam (₹) — khaali chhod sakte hain"
               value={form.price}
               onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <input style={input} disabled={!loggedIn}
               placeholder="Unit (quintal / kg / piece)"
               value={form.unit}
               onChange={(e) => setForm({ ...form, unit: e.target.value })} />
        <input style={input} disabled={!loggedIn}
               placeholder="Matra (jaise: 20 quintal)"
               value={form.quantity}
               onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        <input style={input} disabled={!loggedIn} placeholder="Apna gaon"
               value={form.village}
               onChange={(e) => setForm({ ...form, village: e.target.value })} />
        <input style={input} required disabled={!loggedIn}
               placeholder="Mobile number (khareeddaar call karega)"
               value={form.phone}
               onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <textarea style={input} disabled={!loggedIn} rows={3}
                  placeholder="Aur jankari (quality, kab tak uplabdh...)"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button type="submit" disabled={!loggedIn}>Post lagayein</button>
      </form>
    </div>
  );
}
