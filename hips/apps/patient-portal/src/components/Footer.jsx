import React from "react";
import { Link } from "react-router-dom";

const HOTLINE_NUMBER = import.meta.env.VITE_HOTLINE || "0971 129 058";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "tiendo09711@gmail.com";

export default function Footer({ tenant }) {
  const hospitalName = tenant?.name || "Bệnh viện Đa khoa PTIT";
  const hotlineNumber = tenant?.phone || HOTLINE_NUMBER;

  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div className="footer-brand-block">
            <div className="footer-brand">{hospitalName}</div>
            <div className="footer-copy">
              Không gian trực tuyến dành cho bệnh nhân theo dõi lịch khám, hồ sơ cá nhân,
              kết quả xét nghiệm, đơn thuốc và thông tin thanh toán trong cùng một nơi an toàn, thuận tiện.
            </div>
          </div>

          <div>
            <div className="footer-title">Truy cập nhanh</div>
            <div className="footer-links">
              <Link to="/booking">Đặt lịch khám</Link>
              <Link to="/appointments">Lịch sử khám</Link>
              <Link to="/profile">Hồ sơ cá nhân</Link>
            </div>
          </div>

          <div>
            <div className="footer-title">Hỗ trợ liên hệ</div>
            <div className="footer-contact-item">Hotline: {hotlineNumber}</div>
            <div className="footer-contact-item">Email: {CONTACT_EMAIL}</div>
            {tenant?.address ? <div className="footer-contact-item">Địa chỉ: {tenant.address}</div> : null}
            <div className="footer-contact-item">Hỗ trợ trực tuyến tất cả các ngày trong tuần</div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>Báo Cáo Dự Án Nhóm 2 - HIPS PATIENT PORTAL</div>
        </div>
      </div>
    </footer>
  );
}
