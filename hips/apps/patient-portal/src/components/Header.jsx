import React, { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Tá»•ng quan" },
  { to: "/booking", label: "Äáº·t lá»‹ch" },
  { to: "/reschedule", label: "Đổi lịch" },
  { to: "/appointments", label: "Lá»‹ch sá»­ khÃ¡m" },
  { to: "/records", label: "Bá»‡nh Ã¡n" },
  { to: "/labs", label: "Xét nghiệm" },
  { to: "/prescriptions", label: "ÄÆ¡n thuá»‘c" },
  { to: "/payments", label: "Hoa don" },
];

function BrandMark() {
  return (
    <div className="patient-brand-mark" aria-hidden="true">
      <span className="patient-brand-ring" />
      <span className="patient-brand-cross" />
      <span className="patient-brand-dot" />
    </div>
  );
}

function BellIcon() {
  return (
    <svg className="patient-bell-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3a4 4 0 0 0-4 4v1.1c0 .9-.3 1.8-.9 2.5L5.6 12.5A2 2 0 0 0 7.2 16h9.6a2 2 0 0 0 1.6-3.5l-1.5-1.9a4.1 4.1 0 0 1-.9-2.5V7a4 4 0 0 0-4-4Zm0 18a2.8 2.8 0 0 1-2.6-1.8h5.2A2.8 2.8 0 0 1 12 21Z"
        fill="currentColor"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="patient-menu-trigger-icon">
      <path
        d="M4 6.75C4 6.34 4.34 6 4.75 6h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 6.75Zm0 5.25c0-.41.34-.75.75-.75h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 12Zm0 5.25c0-.41.34-.75.75-.75h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 17.25Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function Header({ user, profile, tenant, onLogout, unreadNotifications = 0 }) {
  const patientName = profile?.fullName || user?.username || "Bá»‡nh nhÃ¢n";
  const hospitalName = tenant?.name || "HIPS Hospital";
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  return (
    <header className="patient-header">
      <div className="patient-header-topbar">
        <div className="container patient-topbar-inner">
          <div className="patient-topbar-copy">
            <h2>Hệ thống chăm sóc bệnh nhân {hospitalName}</h2>
          </div>

          <div className="patient-topbar-actions">
            <NavLink className="patient-account-pill patient-account-link" to="/profile">
              <span className="patient-account-label">{patientName}</span>
            </NavLink>
            <NavLink className="patient-bell-btn" to="/notifications" aria-label="Thông báo">
              <BellIcon />
              {unreadNotifications > 0 ? <span className="patient-bell-badge">{unreadNotifications}</span> : null}
            </NavLink>
            {user ? (
              <button className="btn patient-ghost-btn" onClick={onLogout}>
                ÄÄƒng xuáº¥t
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="patient-header-main">
        <div className="container patient-header-main-inner">
          <div className="patient-brand-side">
            <button
              type="button"
              className={`patient-menu-trigger${isMenuOpen ? " active" : ""}`}
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-controls="patient-drawer-nav"
              aria-label={isMenuOpen ? "ÄÃ³ng menu Ä‘iá»u hÆ°á»›ng" : "Má»Ÿ menu Ä‘iá»u hÆ°á»›ng"}
            >
              <MenuIcon />
            </button>

            <Link className="patient-brand-block" to="/" onClick={() => setIsMenuOpen(false)}>
              <BrandMark />
              <div>
                <div className="patient-brand-kicker">Khu vực bệnh nhân</div>
                <div className="patient-brand-title">{hospitalName}</div>
              </div>
            </Link>
          </div>

          <div className="patient-brand-message">
            <div className="patient-brand-slogan">An tâm theo dõi sức khỏe, nhẹ nhàng chạm tới từng lịch hẹn.</div>
          </div>
        </div>
      </div>

      <div
        className={`patient-drawer-backdrop${isMenuOpen ? " active" : ""}`}
        onClick={() => setIsMenuOpen(false)}
        aria-hidden={!isMenuOpen}
      />

      <aside
        id="patient-drawer-nav"
        className={`patient-drawer${isMenuOpen ? " active" : ""}`}
        aria-hidden={!isMenuOpen}
      >
        <div className="patient-drawer-header">
          <div>
            <div className="patient-drawer-title">{patientName}</div>
          </div>
          <button
            type="button"
            className="patient-drawer-close"
            onClick={() => setIsMenuOpen(false)}
            aria-label="ÄÃ³ng menu Ä‘iá»u hÆ°á»›ng"
          >
            x
          </button>
        </div>

        <div className="patient-drawer-meta">
          <NavLink className="patient-drawer-chip" to="/profile" onClick={() => setIsMenuOpen(false)}>
            Há»“ sÆ¡ bá»‡nh nhÃ¢n
          </NavLink>
          <NavLink className="patient-drawer-chip is-secondary" to="/notifications" onClick={() => setIsMenuOpen(false)}>
            Thông báo{unreadNotifications > 0 ? ` (${unreadNotifications})` : ""}
          </NavLink>
        </div>

        <nav className="patient-drawer-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) => `patient-drawer-link${isActive ? " active" : ""}`}
              onClick={() => setIsMenuOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </header>
  );
}


