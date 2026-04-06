import React from "react";
import { Link, NavLink } from "react-router-dom";
import BrandMark from "./BrandMark.jsx";

const navItems = [
  { to: "/", label: "Tổng quan" },
  { to: "/users", label: "Người dùng" },
  { to: "/departments", label: "Khoa phòng" },
  { to: "/doctors", label: "Nhân sự" },
  { to: "/schedules", label: "Lịch khám" },
  { to: "/news", label: "CMS" },
  { to: "/audit", label: "Audit" },
  { to: "/settings", label: "Cấu hình" },
];

export default function Header({ user, onLogout }) {
  return (
    <header className="staff-header">
      <div className="public-topbar">
        <div className="container public-topbar-inner">
          <div className="public-topbar-text">
            Không gian tác nghiệp nội bộ cho quản trị người dùng, khoa phòng, nhân sự, lịch khám, CMS và cấu hình hệ thống
          </div>

          <div className="public-topbar-actions">
            {user ? (
              <NavLink
                to="/settings"
                className={({ isActive }) => `staff-header-chip${isActive ? " active" : ""}`}
              >
                {user.username}
              </NavLink>
            ) : (
              <div className="staff-header-chip">Chưa đăng nhập</div>
            )}

            {user ? (
              <button className="public-pill-btn public-pill-btn-solid" type="button" onClick={onLogout}>
                Đăng xuất
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="public-brandbar">
        <div className="container public-brandbar-inner">
          <Link className="public-brand" to="/">
            <BrandMark />
            <div>
              <div className="public-brand-name">HIPS Admin Portal</div>
              <div className="public-brand-subtitle">Hệ thống nghiệp vụ nội bộ liên thông cùng public portal</div>
            </div>
          </Link>

          <div className="public-motto">Care In Motion</div>
        </div>
      </div>

      <div className="public-nav-shell">
        <nav className="container public-nav staff-nav">
          <div className="public-nav-links">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
