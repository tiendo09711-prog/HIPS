import React from "react";
import { NavLink } from "react-router-dom";

export default function Header({ user, tenant, onLogout }) {
  const hospitalName = tenant?.name || "HIPS Hospital";
  const tenantCode = tenant?.code || "";

  return (
    <header className="header">
      <div className="container stack-md">
        <div className="row between auto-fit">
          <div>
            <div className="brand-title">Gov Portal {hospitalName}</div>
            <div className="muted top-gap">
              Dịch vụ công và báo cáo y tế định kỳ{tenantCode ? ` • ${tenantCode}` : ""}
            </div>
          </div>
          <div className="row">
            <div className="muted">
              Đăng nhập: <strong>{user?.username || user?.email || "gov"}</strong>
            </div>
            <button className="btn" onClick={onLogout}>Đăng xuất</button>
          </div>
        </div>
        <nav className="nav">
          <NavLink to="/">Tổng quan</NavLink>
          <NavLink to="/reports">Báo cáo định kỳ</NavLink>
          <NavLink to="/epidemic">Dịch tễ</NavLink>
          <NavLink to="/exports">Xuất dữ liệu</NavLink>
          <NavLink to="/audit">Đồng bộ & nhật ký</NavLink>
        </nav>
      </div>
    </header>
  );
}
