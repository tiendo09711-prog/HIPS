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

export default function Header({ user, displayName, onLogout }) {
  const accountName = displayName || user?.fullName || user?.username || "Chưa đăng nhập";
  const accountLabel = user ? `${accountName} • ${user.role}` : "Chưa đăng nhập";

  return (
    <header className="patient-header">
      <div className="patient-header-topbar">
        <div className="container patient-topbar-inner">
          <div className="patient-topbar-copy">
            <h2>Nhóm 02 - HIPS</h2>
          </div>

          <div className="patient-topbar-actions">
            <div className="patient-account-pill">{accountLabel}</div>
            {user ? (
              <button className="btn patient-ghost-btn" onClick={onLogout}>Đăng xuất</button>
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
              <div className="patient-brand-subtitle">Không gian riêng cho bệnh nhân sau đăng nhập</div>
            </div>
          </div>
        </div>
      </div>

      <div className="patient-nav-shell">
        <nav className="container nav patient-nav">
          <NavLink to="/" end>Tổng quan</NavLink>
          <NavLink to="/booking">Đặt lịch khám</NavLink>
          <NavLink to="/appointments">Lịch khám</NavLink>
          <NavLink to="/profile">Hồ sơ</NavLink>
          <NavLink to="/records">Bệnh án</NavLink>
          <NavLink to="/labs">Xét nghiệm</NavLink>
          <NavLink to="/prescriptions">Đơn thuốc</NavLink>
          <NavLink to="/payments">Thanh toán</NavLink>
        </nav>
      </div>
    </header>
  );
}
