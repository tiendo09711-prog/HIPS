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

function BellIcon() {
  return (
    <svg className="patient-bell-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3a4 4 0 0 0-4 4v1.1c0 .9-.3 1.8-.9 2.5L5.6 12.5A2 2 0 0 0 7.2 16h9.6a2 2 0 0 0 1.6-3.5l-1.5-1.9a4.1 4.1 0 0 1-.9-2.5V7a4 4 0 0 0-4-4Zm0 18a2.8 2.8 0 0 1-2.6-1.8h5.2A2.8 2.8 0 0 1 12 21Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function Header({ user, profile, onLogout, unreadNotifications = 0 }) {
  const patientName = profile?.fullName || user?.username || "Bệnh nhân";

  return (
    <header className="patient-header">
      <div className="patient-header-topbar">
        <div className="container patient-topbar-inner">
          <div className="patient-topbar-copy">
            <h2>Hệ thống chăm sóc bệnh nhân HIPS</h2>
          </div>

          <div className="patient-topbar-actions">
            <NavLink className="patient-account-pill patient-account-link" to="/profile">
              <span className="patient-account-label">{patientName}</span>
            </NavLink>
            <NavLink className="patient-bell-btn" to="/notifications" aria-label="Thông báo">
              <BellIcon />
              {unreadNotifications > 0 ? <span className="patient-bell-badge">{unreadNotifications}</span> : null}
            </NavLink>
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
              <div className="patient-brand-kicker">Khu vực bệnh nhân</div>
              <div className="patient-brand-title">HIPS Hospital</div>
            </div>
          </div>

          <div className="patient-brand-message">
            <div className="patient-brand-slogan">An tâm theo dõi sức khỏe, nhẹ nhàng chạm tới từng lịch hẹn.</div>
            <div className="patient-brand-subtitle">
              Hồ sơ, nhắc hẹn và kết quả cận lâm sàng được gom lại trong một không gian riêng tư, gọn gàng.
            </div>
          </div>
        </div>
      </div>

      <div className="patient-nav-shell">
        <nav className="container nav patient-nav">
          <NavLink to="/" end>Tổng quan</NavLink>
          <NavLink to="/booking">Đặt lịch</NavLink>
          <NavLink to="/reschedule">Đổi lịch</NavLink>
          <NavLink to="/appointments">Lịch sử khám</NavLink>
          <NavLink to="/records">Bệnh án</NavLink>
          <NavLink to="/labs">Xét nghiệm</NavLink>
          <NavLink to="/prescriptions">Đơn thuốc</NavLink>
          <NavLink to="/payments">Hóa đơn</NavLink>
        </nav>
      </div>
    </header>
  );
}
