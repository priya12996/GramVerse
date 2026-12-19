import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import "./Header.css";

// Poori site ka shared header — App.jsx me har page ke upar lagta hai.
// Nav labels Hinglish rakhe hain taaki gaon ke users ko turant samajh aaye.
const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/complaints", label: "Complaints" },
  { to: "/marketplace", label: "Village Marketplace" },
  { to: "/directory", label: "Important Numbers" },
  { to: "/map", label: "Map" },
  { to: "/outage", label: "Power & Water" },
  { to: "/lost-found", label: "Lost & Found" },
  { to: "/blood-donors", label: "Blood Donor" },
  { to: "/community", label: "Community" },
];

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lang, setLang] = useState(
    () => localStorage.getItem("gramverse-lang") || "en"
  );
  const [largeText, setLargeText] = useState(
    () => localStorage.getItem("gramverse-large-text") === "1"
  );
  const [speaking, setSpeaking] = useState(false);

  // Accessibility for elderly villagers: bigger text, remembered.
  const toggleLargeText = () => {
    const next = !largeText;
    setLargeText(next);
    localStorage.setItem("gramverse-large-text", next ? "1" : "0");
    document.documentElement.classList.toggle("gv-large-text", next);
  };

  // Read the page aloud in Hindi (browser voice, no server needed).
  const toggleListen = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const main = document.querySelector("main") || document.body;
    const text = Array.from(main.querySelectorAll("h1, h2, h3, p, li"))
      .map((el) => el.innerText.trim())
      .filter(Boolean)
      .join(". ")
      .slice(0, 3000);
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "hi-IN";
    utter.rate = 0.92;
    const hindiVoice = window.speechSynthesis.getVoices()
      .find((v) => v.lang && v.lang.toLowerCase().startsWith("hi"));
    if (hindiVoice) utter.voice = hindiVoice;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  // Kisi bhi link par click ho to mobile menu band ho jaye
  const closeMenu = () => setMenuOpen(false);

  // Home page ka hero isi event ko sunkar apni bhasha badalta hai
  const toggleLang = () => {
    const next = lang === "en" ? "hi" : "en";
    setLang(next);
    localStorage.setItem("gramverse-lang", next);
    window.dispatchEvent(new Event("gramverse-lang-change"));
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const firstName = user?.name ? String(user.name).split(" ")[0] : "Profile";

  return (
    <header className="gv-header">
      <div className="gv-header-inner">
        <Link to="/" onClick={closeMenu} className="gv-logo" aria-label="GramVerse — Home">
          <span className="gv-logo-mark" aria-hidden="true">🌿</span>
          <span className="gv-logo-text">GramVerse</span>
        </Link>

        <button
          type="button"
          className="gv-hamburger"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{menuOpen ? "✕" : "☰"}</span>
        </button>

        <div className={`gv-header-menu${menuOpen ? " open" : ""}`}>
          <nav className="gv-nav" aria-label="Main navigation">
            {[...NAV_LINKS,
              ...(["admin", "panchayat", "official"].includes(user?.role)
                ? [{ to: "/admin", label: "Admin Panel" }] : [])].map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `gv-nav-link${isActive ? " active" : ""}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="gv-header-actions">
            <button
              type="button"
              className="gv-lang-btn"
              onClick={toggleLargeText}
              aria-pressed={largeText}
              aria-label="Toggle large text for easy reading"
              title="Large text"
            >
              {largeText ? "A−" : "A+"}
            </button>
            <button
              type="button"
              className="gv-lang-btn"
              onClick={toggleListen}
              aria-pressed={speaking}
              aria-label={speaking ? "Stop reading aloud" : "Listen to this page in Hindi"}
              title="Listen in Hindi"
            >
              {speaking ? "⏹ Stop" : "🔊 Listen"}
            </button>
            <button
              type="button"
              className="gv-lang-btn"
              onClick={toggleLang}
              aria-label="Switch language / भाषा बदलें"
            >
              {lang === "en" ? "हिंदी" : "English"}
            </button>

            {user ? (
              <>
                <NavLink
                  to="/profile"
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `gv-user-link${isActive ? " active" : ""}`
                  }
                >
                  <span aria-hidden="true">👤</span> {firstName}
                </NavLink>
                <button
                  type="button"
                  className="gv-btn gv-btn-ghost gv-header-btn"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={closeMenu} className="gv-btn gv-btn-ghost gv-header-btn">
                  Login
                </Link>
                <Link to="/register" onClick={closeMenu} className="gv-btn gv-btn-primary gv-header-btn">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
