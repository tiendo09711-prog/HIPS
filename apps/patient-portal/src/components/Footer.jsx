import React from "react";
import { Link } from "react-router-dom";

const HOTLINE_NUMBER = import.meta.env.VITE_HOTLINE || "0971 129 058";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "tiendo09711@gmail.com";

export default function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div className="footer-brand-block">
            <div className="footer-brand">HIPS Patient Portal</div>
            <div className="footer-copy">
              Cổng thông tin dành riêng cho bệnh nhân, hỗ trợ đặt lịch khám, theo dõi lịch hẹn,
              quản lý hồ sơ cá nhân, kết quả xét nghiệm và các khoản thanh toán trong cùng một không gian bảo mật.
            </div>
          </div>

          <div>
            <div className="footer-title">Truy cập nhanh</div>
            <div className="footer-links">
              <Link to="/booking">Đặt lịch khám</Link>
              <Link to="/appointments">Lịch khám</Link>
              <Link to="/profile">Hồ sơ cá nhân</Link>
            </div>
          </div>

          <div>
            <div className="footer-title">Hỗ trợ liên hệ</div>
            <div className="footer-contact-item">Hotline: {HOTLINE_NUMBER}</div>
            <div className="footer-contact-item">Email: {CONTACT_EMAIL}</div>
            <div className="footer-contact-item">Hỗ trợ trực tuyến tất cả các ngày trong tuần</div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>Báo cáo Dự án Nhóm 2</div>
        </div>
      </div>
    </footer>
  );
}
