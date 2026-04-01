import React from "react";
import { NavLink } from "react-router-dom";
import { getStaffCapabilities, getVisibleNavItems } from "../utils/staffAccess.js";

export default function Header({ user, profile, onLogout }) {
  const caps = getStaffCapabilities(profile);
  const navItems = getVisibleNavItems(profile);

  return (
    <header className="header">
      <div className="container stack-lg">
        <div className="row between top-gap">
          <div>
            <div className="brand-title">HIPS - Staff Portal</div>
            <div className="muted">
              Hệ thống nghiệp vụ cho tiếp đón, khám bệnh, cận lâm sàng, cấp phát thuốc và thanh toán.
            </div>
          </div>
          <div className="row auto-fit">
            <div className="badge">{user ? `${user.username} - ${caps.label}` : "Chưa đăng nhập"}</div>
            {user ? <button className="btn" onClick={onLogout}>Đăng xuất</button> : null}
          </div>
        </div>

        <nav className="nav">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to}>{item.label}</NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
