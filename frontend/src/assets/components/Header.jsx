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
            {NAV_LINKS.map((link) => (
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
