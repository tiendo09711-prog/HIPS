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
            <div className="brand-title">HIPS • Staff Portal</div>
            <div className="muted">
              {caps.isDoctor
                ? "Khu vực bác sĩ: khám bệnh, chẩn đoán, xem xét nghiệm và kê đơn"
                : caps.isNurse
                  ? "Khu vực điều dưỡng: tiếp nhận bệnh nhân, lấy dấu hiệu sinh tồn và hỗ trợ điều trị"
                  : "Tiếp nhận bệnh nhân, cập nhật hồ sơ nghiệp vụ và xem lịch làm việc"}
            </div>
          </div>
          <div className="row auto-fit">
            <div className="badge">
              {user ? `${user.username} • ${caps.label}` : "Chưa đăng nhập"}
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
