import React from "react";
import { Link } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Tổng quan" },
  { to: "/reports", label: "Báo cáo định kỳ" },
  { to: "/epidemic", label: "Dịch tễ" },
  { to: "/exports", label: "Xuất dữ liệu" },
  { to: "/audit", label: "Đồng bộ & nhật ký" },
];

export default function Footer({ tenant }) {
  const hospitalName = tenant?.name || "Bệnh viện Đa khoa PTIT";
  const tenantCode = tenant?.code || "-";
  const phone = tenant?.phone || "Chưa cấu hình";
  const address = tenant?.address || "Chưa có địa chỉ đơn vị";

  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">{hospitalName} - Cổng báo cáo</div>
            <div className="footer-copy">
              Nền tảng tổng hợp báo cáo định kỳ, theo dõi dịch tễ và xuất dữ liệu liên thông phục vụ quản lý nhà nước.
            </div>
            <div className="footer-contact-item">Mã đơn vị: {tenantCode}</div>
            <div className="footer-contact-item">Điện thoại: {phone}</div>
            <div className="footer-contact-item">Địa chỉ: {address}</div>
          </div>

          <div className="footer-business">
            <div className="footer-title">Phân hệ nghiệp vụ</div>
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
          <div>Báo Cáo Dự Án Nhóm 2 - HIPS GOV PORTAL</div>
          <div>© {new Date().getFullYear()} {hospitalName}</div>
        </div>
      </div>
    </footer>
  );
}
