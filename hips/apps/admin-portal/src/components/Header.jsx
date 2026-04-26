import React, { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import BrandMark from "./BrandMark.jsx";

const NAV_ITEMS = [
  { to: "/", label: "Tổng quan" },
  { to: "/accounts/patients", label: "Tài khoản" },
  { to: "/departments", label: "Khoa phòng" },
  { to: "/inventory", label: "Kho thuốc" },
  { to: "/revenue", label: "Doanh thu" },
  { to: "/schedules", label: "Lịch khám" },
  { to: "/news", label: "CMS" },
  { to: "/audit", label: "Audit" },
  { to: "/settings", label: "Cấu hình" },
];

const ADMIN_WORKSPACE_LABEL = import.meta.env.VITE_ADMIN_WORKSPACE_LABEL || "Không gian làm việc của quản trị viên";
const ADMIN_PORTAL_LABEL = import.meta.env.VITE_ADMIN_PORTAL_LABEL || "Cổng quản trị";
const HOSPITAL_NAME = import.meta.env.VITE_HOSPITAL_NAME || "Bệnh viện Đa khoa PTIT";
const ADMIN_BRAND_MOTTO =
  import.meta.env.VITE_ADMIN_BRAND_MOTTO || import.meta.env.VITE_HOSPITAL_MOTTO || "Vì sức khỏe nhân dân";

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="staff-menu-trigger-icon">
      <path
        d="M4 6.75C4 6.34 4.34 6 4.75 6h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 6.75Zm0 5.25c0-.41.34-.75.75-.75h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 12Zm0 5.25c0-.41.34-.75.75-.75h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 17.25Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function Header({ user, onLogout }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const displayName = user?.username || "Quản trị viên";
  const roleLabel = "Quản trị hệ thống";
  const domainLabel = "Vận hành trung tâm";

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
    <header className="staff-header">
      <div className="staff-topbar">
        <div className="container staff-topbar-inner">
          <div className="staff-topbar-copy">{ADMIN_WORKSPACE_LABEL}</div>

          <div className="staff-topbar-actions">
            {user ? (
              <NavLink to="/settings" className="staff-account-pill">
                <span className="staff-account-label">{displayName}</span>
              </NavLink>
            ) : (
              <div className="staff-header-chip">Chưa đăng nhập</div>
            )}

            {user ? (
              <button className="btn staff-ghost-btn" type="button" onClick={onLogout}>
                Đăng xuất
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="staff-header-main">
        <div className="container staff-header-main-inner">
          <div className="staff-brand-side">
            <button
              type="button"
              className={`staff-menu-trigger${isMenuOpen ? " active" : ""}`}
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-controls="admin-drawer-nav"
              aria-label={isMenuOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
            >
              <MenuIcon />
            </button>

            <Link className="staff-brand" to="/" onClick={() => setIsMenuOpen(false)}>
              <BrandMark />
              <div className="staff-brand-copy">
                <div className="staff-brand-kicker">{ADMIN_PORTAL_LABEL}</div>
                <div className="staff-brand-title">{HOSPITAL_NAME}</div>
              </div>
            </Link>
          </div>

          <div className="staff-brand-message">
            <div className="staff-brand-slogan">{ADMIN_BRAND_MOTTO}</div>
            <div className="staff-brand-note" aria-label={`${roleLabel} - ${domainLabel}`}>
              <span className="staff-brand-note-pill">{roleLabel}</span>
              <span className="staff-brand-note-separator" aria-hidden="true" />
              <span className="staff-brand-note-pill is-secondary">{domainLabel}</span>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`staff-drawer-backdrop${isMenuOpen ? " active" : ""}`}
        onClick={() => setIsMenuOpen(false)}
        aria-hidden={!isMenuOpen}
      />

      <aside
        id="admin-drawer-nav"
        className={`staff-drawer${isMenuOpen ? " active" : ""}`}
        aria-hidden={!isMenuOpen}
      >
        <div className="staff-drawer-header">
          <div>
            <div className="staff-drawer-title">{displayName}</div>
          </div>
          <button
            type="button"
            className="staff-drawer-close"
            onClick={() => setIsMenuOpen(false)}
            aria-label="Đóng menu điều hướng"
          >
            x
          </button>
        </div>

        <div className="staff-drawer-meta">
          <span className="staff-brand-note-pill">{roleLabel}</span>
          <span className="staff-brand-note-pill is-secondary">{domainLabel}</span>
        </div>

        <nav className="staff-drawer-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) => `staff-drawer-link${isActive ? " active" : ""}`}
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



