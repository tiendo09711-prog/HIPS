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
              He thong nghiep vu cho tiep don, kham benh, can lam sang, cap phat thuoc va thanh toan.
            </div>
          </div>
          <div className="row auto-fit">
            <div className="badge">
              {user ? `${user.username} - ${caps.label}` : "Chua dang nhap"}
            </div>
            {user ? <button className="btn" onClick={onLogout}>Dang xuat</button> : null}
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
