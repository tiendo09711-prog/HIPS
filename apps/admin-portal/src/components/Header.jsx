import React from "react";
import { NavLink } from "react-router-dom";

export default function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="container stack-lg">
        <div className="row between top-gap">
          <div>
            <div className="brand-title">HIPS • Admin Portal</div>
            <div className="muted">
              Quản lý người dùng, khoa phòng, bác sĩ/y tá, lịch khám, nội dung CMS và cấu hình hệ thống
            </div>
          </div>
          <div className="row auto-fit">
            <div className="badge">{user ? `${user.username} • ${user.role}` : "Chưa đăng nhập"}</div>
            {user ? (
              <button className="btn" onClick={onLogout}>
                Đăng xuất
              </button>
            ) : null}
          </div>
        </div>
        <nav className="nav">
          <NavLink to="/">Tổng quan</NavLink>
          <NavLink to="/users">Người dùng</NavLink>
          <NavLink to="/departments">Khoa/phòng</NavLink>
          <NavLink to="/doctors">Bác sĩ/Y tá</NavLink>
          <NavLink to="/schedules">Lịch khám</NavLink>
          <NavLink to="/news">CMS</NavLink>
          <NavLink to="/settings">Cấu hình</NavLink>
        </nav>
      </div>
    </header>
  );
}
