import React from "react";
import { NavLink } from "react-router-dom";

export default function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="container stack-lg">
        <div className="row between top-gap">
          <div>
            <div className="brand-title">HIPS • Staff Portal</div>
            <div className="muted">Tiếp nhận bệnh nhân, cập nhật bệnh án, nhập xét nghiệm, quản lý đơn thuốc, xem lịch làm việc</div>
          </div>
          <div className="row auto-fit">
            <div className="badge">{user ? `${user.username} • ${user.role}` : "Chưa đăng nhập"}</div>
            {user ? <button className="btn" onClick={onLogout}>Đăng xuất</button> : null}
          </div>
        </div>

        <nav className="nav">
          <NavLink to="/">Tổng quan</NavLink>
          <NavLink to="/profile">Hồ sơ staff</NavLink>
          <NavLink to="/schedules">Lịch làm việc</NavLink>
          <NavLink to="/appointments">Tiếp nhận</NavLink>
          <NavLink to="/records">Bệnh án</NavLink>
          <NavLink to="/labs">Xét nghiệm</NavLink>
          <NavLink to="/prescriptions">Đơn thuốc</NavLink>
        </nav>
      </div>
    </header>
  );
}
