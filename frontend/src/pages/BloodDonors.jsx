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
        "Could not load the donor list — the server may be waking up, please try again in a little while."));
    }
  };

  useEffect(() => { load("", false); }, []); // eslint-disable-line

  const submit = async (ev) => {
    ev.preventDefault();
    if (!form.consent) {
      setMsg("Please tick the consent checkbox first — registration is not possible without consent.");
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
      setMsg("✅ Thank you! You are now registered as a blood donor.");
      load();
    } catch (e) {
      setMsg(featureError(e, "Registration failed, please try again."));
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, doneMsg) => {
    try { await fn(); setMsg(doneMsg); load(); }
    catch (e) { setMsg(featureError(e, "Something went wrong, please try again.")); }
  };

  return (
    <div className="gv-page">
      <h1 className="gv-section-title">🩸 Blood Donor Directory</h1>
      <p>
        Find blood donors near your village when you need one and call them
        directly. In an emergency, also call the <a href="tel:108">108</a>{" "}
        ambulance.
      </p>
      <p role="note" className="gv-alert">
        🔒 Privacy: This directory only lists people who registered themselves
        and gave consent. <strong>When you register, your name and mobile
        number will be visible to everyone</strong> so that people in need can
        call you. You can remove your record at any time or mark yourself
        "not available right now".
      </p>

      {msg && <p role="alert" className="gv-alert">{msg}</p>}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "1rem 0 0.5rem" }}>
        <button type="button"
                className={group === "" ? "gv-btn gv-btn-primary" : "gv-btn gv-btn-ghost"}
                onClick={() => { setGroup(""); load("", availableOnly); }}>
          All groups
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
        Show only currently available donors
      </label>

      {donors === null && <p className="gv-empty">Loading donor list…</p>}
      {donors?.length === 0 && !msg && (
        <p className="gv-empty">
          {group
            ? `No donor with blood group ${group} is registered yet.`
            : "No donors registered yet — be the first donor!"}
        </p>
      )}

      <div className="gv-grid">
        {donors?.map((d) => (
          <div key={d.id} className="gv-card">
            <span className="gv-badge">🩸 {d.blood_group}</span>{" "}
            <span className="gv-badge">
              {d.available ? "✅ Available" : "⏸️ Not available right now"}
            </span>
            <h3 style={{ margin: "0.5rem 0 0.25rem" }}>{d.name}</h3>
            {d.village && <p style={{ margin: "0.25rem 0" }}>📍 {d.village}</p>}
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <a className="gv-btn gv-btn-primary" href={`tel:${d.phone}`}>
                📞 Call: {d.phone}
              </a>
              {d.mine && (
                <>
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(
                            () => setDonorAvailability(d.id, !d.available),
                            d.available
                              ? "You have been marked as 'not available right now'."
                              : "You have been marked as 'available'.")}>
                    {d.available ? "Not available right now" : "I am available"}
                  </button>
                  <button type="button" className="gv-btn gv-btn-ghost"
                          onClick={() => act(() => deleteBloodDonor(d.id),
                            "Your donor record has been removed.")}>
                    Remove my record
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <section className="gv-card" style={{ marginTop: "1.5rem" }}>
        <h2 className="gv-section-title">Become a blood donor (register)</h2>
        {!loggedIn ? (
          <p className="gv-empty">
            Please <Link to="/login">log in</Link> first to register as a donor.
          </p>
        ) : (
          <form onSubmit={submit}>
            <input className="gv-input" required placeholder="Your name"
                   value={form.name}
                   onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <select className="gv-select" value={form.blood_group}
                    onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <input className="gv-input" placeholder="Your village"
                   value={form.village}
                   onChange={(e) => setForm({ ...form, village: e.target.value })} />
            <input className="gv-input" required
                   placeholder="Mobile number (visible to everyone, people will call you)"
                   value={form.phone}
                   onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <label style={{ display: "block", margin: "0.75rem 0" }}>
              <input type="checkbox" checked={form.consent}
                     onChange={(e) => setForm({ ...form, consent: e.target.checked })} />{" "}
              I agree that my name, blood group, village and mobile number
              will be shown to everyone in this directory so that people can
              call me when needed. (Registration is not possible without this
              consent.)
            </label>
            <button type="submit" className="gv-btn gv-btn-primary"
                    disabled={busy || !form.consent}>
              {busy ? "Registering…" : "Register as donor"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
