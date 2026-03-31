import React from "react";
import { NavLink } from "react-router-dom";
import { getDoctorNavItems, getDoctorPortalLabel } from "../utils/doctorPortal.js";

export default function Header({ user, profile, onLogout }) {
  void profile;
  const navItems = getDoctorNavItems();
  const doctorLabel = getDoctorPortalLabel();

  return (
    <header className="header">
      <div className="container stack-lg">
        <div className="row between top-gap">
          <div>
            <div className="brand-title">HIPS • Doctor Portal</div>
            <div className="muted">
              Khu vực bác sĩ: khám bệnh, chẩn đoán, xem xét nghiệm và kê đơn
            </div>
          </div>
          <div className="row auto-fit">
            <div className="badge">
              {user ? `${user.username} • ${doctorLabel}` : "Chưa đăng nhập"}
            </div>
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
