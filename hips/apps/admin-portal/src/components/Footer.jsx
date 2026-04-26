import React from "react";
import { Link } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/accounts/patients", label: "Tài khoản" },
  { to: "/departments", label: "Khoa phòng" },
  { to: "/schedules", label: "Lịch khám" },
  { to: "/news", label: "CMS" },
  { to: "/audit", label: "Audit" },
  { to: "/settings", label: "Cấu hình" },
];

export default function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">Cổng quản trị HIPS</div>
            <div className="footer-copy">
              Nền tảng hỗ trợ quản trị và vận hành tập trung cho toàn bộ dữ liệu, nhân sự và cấu hình trong hệ thống HIPS.
            </div>
          </div>

          <div className="footer-business">
            <div className="footer-title">Vận hành</div>
            <div className="footer-links">
              {NAV_ITEMS.map((item) => (
                <Link key={item.to} to={item.to}>
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>Báo Cáo Dự Án Nhóm 2 - HIPS ADMIN PORTAL</div>
        </div>
      </div>
    </footer>
  );
}
