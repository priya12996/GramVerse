import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getBloodDonors, registerBloodDonor, setDonorAvailability,
  deleteBloodDonor, BLOOD_GROUPS, featureError, isLoggedIn,
} from "../services/villager2Service";

// Blood Donor Directory: sirf opt-in donor — consent checkbox ke bina
// register nahi hota, kyunki naam aur mobile number sabko dikhega.
// Blood group filter se search, call button se seedha call. Donor khud
// availability badal sakta hai aur apna record hata sakta hai.
// Nakli donor nahi — backend purana ho to saaf message.
export default function BloodDonors() {
  const [donors, setDonors] = useState(null);
  const [group, setGroup] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => {
    let name;
    try { name = JSON.parse(localStorage.getItem("user") || "{}").name || ""; }
    catch { name = ""; }
    return { name, blood_group: "O+", village: "", phone: "", consent: false };
  });
  const loggedIn = isLoggedIn();

  const load = async (g = group, avail = availableOnly) => {
    try {
      const r = await getBloodDonors(g || undefined, avail);
      setDonors(r.donors || []);
      setMsg("");
    } catch (e) {
      setDonors([]);
      setMsg(featureError(e,
        "Donor list load nahi ho payi — server jaag raha hoga, thodi der baad try karein."));
    }
  };

  useEffect(() => { load("", false); }, []); // eslint-disable-line

  const submit = async (ev) => {
    ev.preventDefault();
    if (!form.consent) {
      setMsg("Pehle consent wala checkbox tick karein — bina sahmati register nahi hoga.");
      return;
    }
    setBusy(true);
    try {
      await registerBloodDonor({
        name: form.name.trim(),
        blood_group: form.blood_group,
        village: form.village.trim() || null,
        phone: form.phone.trim(),
        consent: true,
      });
      setMsg("✅ Dhanyavaad! Aap blood donor ke roop me register ho gaye.");
      load();
    } catch (e) {
      setMsg(featureError(e, "Register nahi ho paya, dobara try karein."));
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, doneMsg) => {
    try { await fn(); setMsg(doneMsg); load(); }
    catch (e) { setMsg(featureError(e, "Nahi ho paya, dobara try karein.")); }
  };

  return (
    <div className="gv-page">
      <h1 className="gv-section-title">🩸 Blood Donor Directory</h1>
      <p>
        Zaroorat padne par apne gaon ke aas-paas ke blood donor dhoondhein
        aur seedha call karein. Aapat sthiti me <a href="tel:108">108</a>{" "}
        ambulance par bhi call karein.
      </p>
      <p role="note" className="gv-alert">
        🔒 Privacy: Is directory me sirf wahi log hain jinhone khud register
        karke sahmati di hai. <strong>Register karne par aapka naam aur
        mobile number sabko dikhega</strong> taaki zarooratmand call kar
        sake. Aap kabhi bhi apna record hata sakte hain ya "abhi uplabdh
        nahi" mark kar sakte hain.
      </p>

      {msg && <p role="alert" className="gv-alert">{msg}</p>}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "1rem 0 0.5rem" }}>
        <button type="button"
                className={group === "" ? "gv-btn gv-btn-primary" : "gv-btn gv-btn-ghost"}
                onClick={() => { setGroup(""); load("", availableOnly); }}>
          Sab group
        </button>
        {BLOOD_GROUPS.map((g) => (
          <button key={g} type="button"
                  className={group === g ? "gv-btn gv-btn-primary" : "gv-btn gv-btn-ghost"}
                  onClick={() => { setGroup(g); load(g, availableOnly); }}>
            {g}
          </button>
        ))}
      </div>
      <label style={{ display: "block", marginBottom: "1rem" }}>
        <input type="checkbox" checked={availableOnly}
               onChange={(e) => {
                 setAvailableOnly(e.target.checked);
                 load(group, e.target.checked);
               }} />{" "}
        Sirf abhi uplabdh donor dikhayein
      </label>

      {donors === null && <p className="gv-empty">Donor list load ho rahi hai…</p>}
      {donors?.length === 0 && !msg && (
        <p className="gv-empty">
          {group
            ? `${group} group ka abhi koi donor register nahi hai.`
            : "Abhi koi donor register nahi hai — pehle donor aap banein!"}
        </p>
      )}

      <div className="gv-grid">
        {donors?.map((d) => (
          <div key={d.id} className="gv-card">
            <span className="gv-badge">🩸 {d.blood_group}</span>{" "}
            <span className="gv-badge">
              {d.available ? "✅ Uplabdh hai" : "⏸️ Abhi uplabdh nahi"}
            </span>
            <h3 style={{ margin: "0.5rem 0 0.25rem" }}>{d.name}</h3>
            {d.village && <p style={{ margin: "0.25rem 0" }}>📍 {d.village}</p>}
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <a className="gv-btn gv-btn-primary" href={`tel:${d.phone}`}>
                📞 Call karein: {d.phone}
              </a>
              {d.mine && (
                <>
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(
                            () => setDonorAvailability(d.id, !d.available),
                            d.available
                              ? "Aapko 'abhi uplabdh nahi' mark kar diya."
                              : "Aapko 'uplabdh' mark kar diya.")}>
                    {d.available ? "Abhi uplabdh nahi" : "Uplabdh hoon"}
                  </button>
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(() => deleteBloodDonor(d.id),
                            "Aapka donor record hata diya gaya.")}>
                    Mera record hatayein
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <section className="gv-card" style={{ marginTop: "1.5rem" }}>
        <h2 className="gv-section-title">Blood donor banein (register karein)</h2>
        {!loggedIn ? (
          <p className="gv-empty">
            Donor register karne ke liye pehle <Link to="/login">login karein</Link>.
          </p>
        ) : (
          <form onSubmit={submit}>
            <input className="gv-input" required placeholder="Aapka naam"
                   value={form.name}
                   onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <select className="gv-select" value={form.blood_group}
                    onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <input className="gv-input" placeholder="Apna gaon"
                   value={form.village}
                   onChange={(e) => setForm({ ...form, village: e.target.value })} />
            <input className="gv-input" required
                   placeholder="Mobile number (sabko dikhega, log call karenge)"
                   value={form.phone}
                   onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <label style={{ display: "block", margin: "0.75rem 0" }}>
              <input type="checkbox" checked={form.consent}
                     onChange={(e) => setForm({ ...form, consent: e.target.checked })} />{" "}
              Main sahmat hoon ki mera naam, blood group, gaon aur mobile
              number is directory me sabko dikhaya jaye taaki zaroorat padne
              par log mujhe call kar sakein. (Bina is sahmati ke register
              nahi hoga.)
            </label>
            <button type="submit" className="gv-btn gv-btn-primary"
                    disabled={busy || !form.consent}>
              {busy ? "Register ho raha hai…" : "Donor register karein"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
