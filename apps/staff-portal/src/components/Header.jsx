import React from "react";
import { Link, NavLink } from "react-router-dom";
import { getVisibleNavItems } from "../utils/staffAccess.js";
import BrandMark from "./BrandMark.jsx";

export default function Header({ user, profile, onLogout }) {
  const navItems = getVisibleNavItems(profile);
  const displayName = profile?.fullName || user?.username || "Nhân sự";
  const roleLabel = profile?.staffLabel || "Nhân sự y tế";
  const departmentName = profile?.department?.name || "Điều phối liên khoa";

  return (
    <header className="staff-header">
      <div className="staff-topbar">
        <div className="container staff-topbar-inner">
          <div className="staff-topbar-copy">
            Kết nối tiếp đón, khám bệnh, cận lâm sàng, nhà thuốc và thu ngân trong một nhịp vận hành thống nhất.
          </div>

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
              <div className="staff-brand-kicker">Khối vận hành</div>
              <div className="staff-brand-title">HIPS Hospital</div>
              <div className="staff-brand-subtitle">Hệ thống điều hành bệnh viện</div>
            </div>
          </Link>

          <div className="staff-brand-message">
            <div className="staff-brand-slogan">
              Nhịp trực mạch lạc, ưu tiên rõ ràng và xử lý nhanh ở từng điểm chạm chăm sóc.
            </div>
            <div className="staff-brand-note">
              {roleLabel} • {departmentName}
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
