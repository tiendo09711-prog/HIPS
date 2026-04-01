import React from "react";
import { NavLink } from "react-router-dom";

export default function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="container stack-md">
        <div className="row between auto-fit">
          <div>
            <div className="brand-title">HIPS Gov Portal</div>
            <div className="muted top-gap">Dich vu cong va bao cao y te dinh ky</div>
          </div>
          <div className="row">
            <div className="muted">
              Dang nhap: <strong>{user?.username || user?.email || "gov"}</strong>
            </div>
            <button className="btn" onClick={onLogout}>Dang xuat</button>
          </div>
        </div>
        <nav className="nav">
          <NavLink to="/">Tong quan</NavLink>
          <NavLink to="/reports">Bao cao dinh ky</NavLink>
          <NavLink to="/epidemic">Dich te</NavLink>
          <NavLink to="/exports">Xuat du lieu</NavLink>
          <NavLink to="/audit">Dong bo & nhat ky</NavLink>
        </nav>
      </div>
    </header>
  );
}
