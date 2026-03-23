import React from "react";
import { NavLink } from "react-router-dom";

export default function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="container stack-lg">
        <div className="row between top-gap">
          <div>
            <div className="brand-title">HIPS • Patient Portal</div>
            <div className="muted">Cổng bệnh nhân: hồ sơ, lịch sử khám, bệnh án, xét nghiệm, đơn thuốc, thanh toán</div>
          </div>
          <div className="row auto-fit">
            <div className="badge">{user ? `${user.username} • ${user.role}` : "Chưa đăng nhập"}</div>
            {user ? (
              <button className="btn" onClick={onLogout}>Đăng xuất</button>
            ) : null}
          </div>
        </div>

        <nav className="nav">
          <NavLink to="/">Tổng quan</NavLink>
          <NavLink to="/profile">Hồ sơ</NavLink>
          <NavLink to="/appointments">Lịch sử khám</NavLink>
          <NavLink to="/records">Bệnh án</NavLink>
          <NavLink to="/labs">Xét nghiệm</NavLink>
          <NavLink to="/prescriptions">Đơn thuốc</NavLink>
          <NavLink to="/payments">Thanh toán</NavLink>
        </nav>
      </div>
    </header>
  );
}
