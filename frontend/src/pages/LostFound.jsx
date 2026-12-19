import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getLostFound, createLostFoundPost, closeLostFoundPost,
  deleteLostFoundPost, featureError, isLoggedIn, timeAgoHindi,
} from "../services/villager2Service";

// Khoya-Paya (Lost & Found): pashu, document, mobile ya anya cheez
// khoyi/mili ho to post karein. Sirf post karne wala "mil gaya / band
// karo" ya delete kar sakta hai. Nakli data nahi — backend purana ho
// to saaf message.
const POST_TYPES = [
  ["", "Sab"], ["khoya", "🔍 Khoya hai"], ["paya", "✅ Paya hai (mila hai)"],
];
const CATEGORIES = [
  ["", "Sab"], ["pashu", "🐄 Pashu"], ["document", "📄 Document"],
  ["mobile", "📱 Mobile"], ["anya", "📦 Anya"],
];
const CAT_LABEL = Object.fromEntries(CATEGORIES.slice(1));

export default function LostFound() {
  const [posts, setPosts] = useState(null);
  const [postType, setPostType] = useState("");
  const [category, setCategory] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    post_type: "khoya", category: "pashu", title: "",
    description: "", village: "", phone: "",
  });
  const loggedIn = isLoggedIn();

  const load = async (pt = postType, cat = category) => {
    try {
      const r = await getLostFound(pt || undefined, cat || undefined);
      setPosts(r.posts || []);
      setMsg("");
    } catch (e) {
      setPosts([]);
      setMsg(featureError(e,
        "Post load nahi ho paye — server jaag raha hoga, thodi der baad try karein."));
    }
  };

  useEffect(() => { load("", ""); }, []); // eslint-disable-line

  const submit = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    try {
      await createLostFoundPost({
        post_type: form.post_type,
        category: form.category,
        title: form.title.trim(),
        description: form.description.trim() || null,
        village: form.village.trim() || null,
        phone: form.phone.trim(),
      });
      setMsg("✅ Aapki post lag gayi!");
      setForm({ ...form, title: "", description: "" });
      load();
    } catch (e) {
      setMsg(featureError(e, "Post nahi lagi, dobara try karein."));
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, id, doneMsg) => {
    try { await fn(id); setMsg(doneMsg); load(); }
    catch (e) { setMsg(featureError(e, "Nahi ho paya, dobara try karein.")); }
  };

  return (
    <div className="gv-page">
      <h1 className="gv-section-title">🔍 Khoya-Paya (Lost &amp; Found)</h1>
      <p>
        Pashu, document, mobile ya koi cheez kho gayi hai — ya aapko kuch
        mila hai? Yahan post karein taaki sahi malik tak baat pahunche.
        Sampark karne se pehle pehchan pakki karein (document/mobile ke
        number ka kuch hissa poochh kar tasalli karein).
      </p>

      {msg && <p role="alert" className="gv-alert">{msg}</p>}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "1rem 0 0.5rem" }}>
        {POST_TYPES.map(([value, label]) => (
          <button key={value} type="button"
                  className={postType === value ? "gv-btn gv-btn-primary" : "gv-btn gv-btn-ghost"}
                  onClick={() => { setPostType(value); load(value, category); }}>
            {label}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        {CATEGORIES.map(([value, label]) => (
          <button key={value} type="button"
                  className={category === value ? "gv-btn gv-btn-primary" : "gv-btn gv-btn-ghost"}
                  onClick={() => { setCategory(value); load(postType, value); }}>
            {label}
          </button>
        ))}
      </div>

      {posts === null && <p className="gv-empty">Post load ho rahe hain…</p>}
      {posts?.length === 0 && !msg && (
        <p className="gv-empty">Abhi koi post nahi hai — pehli post aap lagayein!</p>
      )}

      <div className="gv-grid">
        {posts?.map((p) => (
          <div key={p.id} className="gv-card">
            <span className="gv-badge">
              {p.post_type === "khoya" ? "🔍 Khoya hai" : "✅ Paya hai"}
            </span>{" "}
            <span className="gv-badge">{CAT_LABEL[p.category] || p.category}</span>
            <h3 style={{ margin: "0.5rem 0 0.25rem" }}>{p.title}</h3>
            {p.description && <p style={{ margin: "0.25rem 0" }}>{p.description}</p>}
            <p style={{ margin: "0.25rem 0" }}>
              {p.author_name}
              {p.village ? ` · ${p.village}` : ""} · {timeAgoHindi(p.created_at)}
            </p>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <a className="gv-btn gv-btn-primary" href={`tel:${p.phone}`}>
                📞 Call karein: {p.phone}
              </a>
              {p.mine && (
                <>
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(closeLostFoundPost, p.id,
                            "✅ Post band kar di gayi. Badhai ho!")}>
                    Mil gaya / Band karo
                  </button>
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(deleteLostFoundPost, p.id,
                            "Post hata di gayi.")}>
                    Post hatayein
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <section className="gv-card" style={{ marginTop: "1.5rem" }}>
        <h2 className="gv-section-title">Apni post lagayein</h2>
        {!loggedIn ? (
          <p className="gv-empty">
            Post lagane ke liye pehle <Link to="/login">login karein</Link>.
          </p>
        ) : (
          <form onSubmit={submit}>
            <select className="gv-select" value={form.post_type}
                    onChange={(e) => setForm({ ...form, post_type: e.target.value })}>
              <option value="khoya">🔍 Khoya hai (meri cheez kho gayi)</option>
              <option value="paya">✅ Paya hai (mujhe kuch mila hai)</option>
            </select>
            <select className="gv-select" value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.slice(1).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <input className="gv-input" required
                   placeholder="Kya khoya/mila? (jaise: Kaali bhains, Aadhaar card)"
                   value={form.title}
                   onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <textarea className="gv-textarea" rows={3}
                      placeholder="Pehchan / jankari (rang, nishan, kahan khoya/mila, kab...)"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <input className="gv-input" placeholder="Apna gaon"
                   value={form.village}
                   onChange={(e) => setForm({ ...form, village: e.target.value })} />
            <input className="gv-input" required
                   placeholder="Sampark mobile number (log call karenge)"
                   value={form.phone}
                   onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <button type="submit" className="gv-btn gv-btn-primary" disabled={busy}>
              {busy ? "Post bhej rahe hain…" : "Post lagayein"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
