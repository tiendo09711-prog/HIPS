import React from "react";
import { NavLink } from "react-router-dom";

export default function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="container stack-lg">
        <div className="row between top-gap">
          <div>
            <div className="brand-title">HIPS - Admin Portal</div>
            <div className="muted">
              Quan tri danh muc, staff, lich lam viec, CMS, thong ke van hanh va audit.
            </div>
          </div>
          <div className="row auto-fit">
            <div className="badge">{user ? `${user.username} - ${user.role}` : "Chua dang nhap"}</div>
            {user ? <button className="btn" onClick={onLogout}>Dang xuat</button> : null}
          </div>
        </div>
        <nav className="nav">
          <NavLink to="/">Tong quan</NavLink>
          <NavLink to="/users">Nguoi dung</NavLink>
          <NavLink to="/departments">Khoa phong</NavLink>
          <NavLink to="/doctors">Nhan su</NavLink>
          <NavLink to="/schedules">Lich kham</NavLink>
          <NavLink to="/news">CMS</NavLink>
          <NavLink to="/audit">Audit</NavLink>
          <NavLink to="/settings">Cau hinh</NavLink>
        </nav>
      </div>
    </header>
  );
}
