import React from "react";
import { NavLink } from "react-router-dom";

export default function Header() {
  return (
    <header className="header">
      <div className="container">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>HIPS • Public Portal</div>
            <div className="muted" style={{ fontSize: 13 }}>Cổng thông tin điện tử bệnh viện</div>
          </div>

          <div className="nav">
            <NavLink to="/">Trang chủ</NavLink>
            <NavLink to="/about">Giới thiệu</NavLink>
            <NavLink to="/news">Tin tức</NavLink>
            <NavLink to="/departments">Khoa/Phòng</NavLink>
            <NavLink to="/doctors">Bác sĩ</NavLink>
            <NavLink to="/schedule">Lịch khám</NavLink>
            <NavLink to="/appointment">Đăng ký khám</NavLink>
            <NavLink to="/results">Tra cứu kết quả</NavLink>
            <NavLink to="/login">Đăng nhập</NavLink>
          </div>
        </div>
      </div>
    </header>
  );
}