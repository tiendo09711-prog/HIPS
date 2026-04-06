import React from "react";
import { Link } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/users", label: "Người dùng" },
  { to: "/departments", label: "Khoa phòng" },
  { to: "/doctors", label: "Nhân sự" },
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
            <div className="footer-brand">HIPS Admin Portal</div>
            <div className="footer-copy">
              Không gian quản trị trung tâm để điều phối người dùng, khoa phòng, nhân sự, lịch khám, nội dung và cấu hình hệ thống trên cùng một giao diện thống nhất.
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
