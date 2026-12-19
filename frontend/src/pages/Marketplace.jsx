import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./Marketplace.css";
import {
  getMarketplace, createMarketplacePost,
  markMarketplaceSold, deleteMarketplacePost,
} from "../services/villagerService";

// Gaon ka bazaar: fasal, pashu, auzaar, beej bechna-kharidna.
// Post backend DB me real save hoti hai; sirf post karne wala sold/delete
// kar sakta hai. Backend purana ho to saaf message, nakli post nahi.
const CATEGORIES = [
  ["", "All"], ["fasal", "🌾 Crops"], ["pashu", "🐄 Livestock"],
  ["auzaar", "🚜 Tools/Machines"], ["beej", "🌱 Seeds/Fertilizer"], ["other", "📦 Other"],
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
        ? "The marketplace will go live after the backend update."
        : "Could not load posts — the server may be waking up, please try again in a little while.");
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
      setMsg("✅ Your post is live!");
      setForm({ ...form, title: "", price: "", quantity: "", description: "" });
      load();
    } catch (e) {
      setMsg(e.status === 404
        ? "The marketplace will go live after the backend update."
        : e.message || "Post could not be published, please try again.");
    }
  };

  const act = async (fn, id, doneMsg) => {
    try { await fn(id); setMsg(doneMsg); load(); }
    catch (e) { setMsg(e.message || "Something went wrong."); }
  };


  return (
    <div className="marketplace">

      <main className="marketplace-main">
      <span className="marketplace-label">VILLAGE MARKETPLACE</span>
      <h1>🧺 Village Marketplace (Buy &amp; Sell)</h1>
      <p className="marketplace-subtitle">Crops, livestock, tools and seeds — buy and sell right here in the village.
         Inspect the item and confirm the price before paying.</p>

      <div className="marketplace-categories">
        {CATEGORIES.map(([value, label]) => (
          <button key={value} type="button"
                  className={category === value ? "selected" : ""}
                  onClick={() => { setCategory(value); load(value); }}>
            {label}
          </button>
        ))}
      </div>

      {msg && <p role="alert" className="marketplace-msg">{msg}</p>}
      {posts === null && <p className="marketplace-empty">Loading posts…</p>}
      {posts?.length === 0 && !msg &&
        <p className="marketplace-empty">No posts yet — be the first to post!</p>}
      {posts?.map((p) => (
        <div key={p.id} className="marketplace-card">
          <strong className="post-type">{p.post_type === "sell" ? "🟢 Selling" : "🔵 Buying"}</strong>
          {" · "}{CAT_LABEL[p.category] || p.category}
          <h3>{p.title}</h3>
          {p.price != null &&
            <p className="price">💰 ₹{p.price}{p.unit ? ` / ${p.unit}` : ""}
              {p.quantity ? ` · Quantity: ${p.quantity}` : ""}</p>}
          {p.description && <p>{p.description}</p>}
          <p className="author">
            {p.author_name}{p.village ? ` · ${p.village}` : ""} ·{" "}
            <a href={`tel:${p.phone}`}>📞 {p.phone}</a>
          </p>
          {p.mine && (
            <div className="card-actions">
              <button type="button" className="marketplace-btn secondary"
                      onClick={() => act(markMarketplaceSold, p.id, "✅ Marked as sold.")}>
                Mark as sold / done
              </button>{" "}
              <button type="button" className="marketplace-btn secondary"
                      onClick={() => act(deleteMarketplacePost, p.id, "Post removed.")}>
                Remove post
              </button>
            </div>
          )}
        </div>
      ))}

      <section className="marketplace-form-card">
      <h2>Create your post</h2>
      {!loggedIn && <p className="marketplace-empty">Please log in first to create a post.</p>}
      <form onSubmit={submit}>
        <select className="marketplace-input" value={form.post_type} disabled={!loggedIn}
                onChange={(e) => setForm({ ...form, post_type: e.target.value })}>
          <option value="sell">Selling</option>
          <option value="buy">Buying</option>
        </select>
        <input className="marketplace-input" required disabled={!loggedIn}
               placeholder="What do you want to sell/buy? (e.g. Wheat, 20 quintals)"
               value={form.title}
               onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select className="marketplace-input" value={form.category} disabled={!loggedIn}
                onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.slice(1).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input className="marketplace-input" type="number" min="0" disabled={!loggedIn}
               placeholder="Price (₹) — you may leave this blank"
               value={form.price}
               onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <input className="marketplace-input" disabled={!loggedIn}
               placeholder="Unit (quintal / kg / piece)"
               value={form.unit}
               onChange={(e) => setForm({ ...form, unit: e.target.value })} />
        <input className="marketplace-input" disabled={!loggedIn}
               placeholder="Quantity (e.g. 20 quintals)"
               value={form.quantity}
               onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        <input className="marketplace-input" disabled={!loggedIn} placeholder="Your village"
               value={form.village}
               onChange={(e) => setForm({ ...form, village: e.target.value })} />
        <input className="marketplace-input" required disabled={!loggedIn}
               placeholder="Mobile number (buyers will call you)"
               value={form.phone}
               onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <textarea className="marketplace-input" disabled={!loggedIn} rows={3}
                  placeholder="More details (quality, available until...)"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button type="submit" className="marketplace-btn" disabled={!loggedIn}>Publish Post</button>
      </form>
      </section>
      </main>
    </div>
  );
}
