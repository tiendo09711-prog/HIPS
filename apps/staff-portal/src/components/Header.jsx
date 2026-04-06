import React from "react";
import { Link, NavLink } from "react-router-dom";
import { getVisibleNavItems } from "../utils/staffAccess.js";
import BrandMark from "./BrandMark.jsx";

const STAFF_WORKSPACE_LABEL = import.meta.env.VITE_STAFF_WORKSPACE_LABEL || "Không gian làm việc của nhân viên";
const STAFF_PORTAL_LABEL = import.meta.env.VITE_STAFF_PORTAL_LABEL || "Staff Portal";
const HOSPITAL_NAME = import.meta.env.VITE_HOSPITAL_NAME || "HIPS Hospital";
const STAFF_BRAND_MOTTO =
  import.meta.env.VITE_STAFF_BRAND_MOTTO || import.meta.env.VITE_HOSPITAL_MOTTO || "Vì sức khỏe nhân dân";

export default function Header({ user, profile, onLogout }) {
  const navItems = getVisibleNavItems(profile);
  const displayName = profile?.fullName || user?.username || "Nhân sự";
  const roleLabel = profile?.staffLabel || "Nhân sự y tế";
  const departmentName = profile?.department?.name || "Điều phối liên khoa";

  return (
    <header className="staff-header">
      <div className="staff-topbar">
        <div className="container staff-topbar-inner">
          <div className="staff-topbar-copy">{STAFF_WORKSPACE_LABEL}</div>

          <div className="staff-topbar-actions">
            {user ? (
              <NavLink to="/profile" className="staff-account-pill">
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
          <Link className="staff-brand" to="/">
            <BrandMark />
            <div className="staff-brand-copy">
              <div className="staff-brand-kicker">{STAFF_PORTAL_LABEL}</div>
              <div className="staff-brand-title">{HOSPITAL_NAME}</div>
            </div>
          </Link>

          <div className="staff-brand-message">
            <div className="staff-brand-slogan">{STAFF_BRAND_MOTTO}</div>
            <div className="staff-brand-note" aria-label={`${roleLabel} - ${departmentName}`}>
              <span className="staff-brand-note-pill">{roleLabel}</span>
              <span className="staff-brand-note-separator" aria-hidden="true" />
              <span className="staff-brand-note-pill is-secondary">{departmentName}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="staff-nav-shell">
        <nav className="container staff-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) => `staff-nav-link${isActive ? " active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
