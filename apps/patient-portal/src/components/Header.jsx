import React from "react";
import { NavLink } from "react-router-dom";

function BrandMark() {
  return (
    <div className="patient-brand-mark" aria-hidden="true">
      <span className="patient-brand-ring" />
      <span className="patient-brand-cross" />
      <span className="patient-brand-dot" />
    </div>
  );
}

export default function Header({ user, onLogout, unreadNotifications = 0 }) {
  const accountLabel = user ? `${user.username} | ${user.role}` : "Chua dang nhap";
  const notificationLabel = unreadNotifications > 0 ? `Thong bao (${unreadNotifications})` : "Thong bao";

  return (
    <header className="patient-header">
      <div className="patient-header-topbar">
        <div className="container patient-topbar-inner">
          <div className="patient-topbar-copy">
            <h2>Nhom 02 - HIPS</h2>
          </div>

          <div className="patient-topbar-actions">
            <div className="patient-account-pill">{accountLabel}</div>
            {user ? (
              <button className="btn patient-ghost-btn" onClick={onLogout}>Dang xuat</button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="patient-header-main">
        <div className="container patient-header-main-inner">
          <div className="patient-brand-block">
            <BrandMark />
            <div>
              <div className="patient-brand-kicker">Patient Portal</div>
              <div className="patient-brand-title">HIPS Hospital</div>
              <div className="patient-brand-subtitle">Khong gian rieng cho benh nhan sau khi dang nhap</div>
            </div>
          </div>
        </div>
      </div>

      <div className="patient-nav-shell">
        <nav className="container nav patient-nav">
          <NavLink to="/" end>Tong quan</NavLink>
          <NavLink to="/notifications">{notificationLabel}</NavLink>
          <NavLink to="/profile">Ho so</NavLink>
          <NavLink to="/booking">Dat lich/Doi lich</NavLink>
          <NavLink to="/appointments">Lich su kham</NavLink>
          <NavLink to="/records">Benh an</NavLink>
          <NavLink to="/labs">Xet nghiem</NavLink>
          <NavLink to="/prescriptions">Don thuoc</NavLink>
          <NavLink to="/payments">Hoa don</NavLink>
        </nav>
      </div>
    </header>
  );
}
