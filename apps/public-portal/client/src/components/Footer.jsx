import React from "react";
import { Link } from "react-router-dom";
import { buildPatientLoginUrl } from "../auth/navigation.js";

const HOTLINE_NUMBER = import.meta.env.VITE_HOTLINE || "0971 129 058";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "tiendo09711@gmail.com";

export default function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">HIPS Public Portal</div>
            <div className="footer-copy">
              Cổng thông tin bệnh viện dành cho người dân, hỗ trợ xem tin tức và các nội dung giới thiệu chung.
              Những nghiệp vụ cá nhân như đặt lịch, tra cứu lịch nay được chuyển vào Patient Portal sau đăng nhập.
            </div>
          </div>

          <div>
            <div className="footer-title">Liên kết nhanh</div>
            <div className="footer-links">
              <Link to={buildPatientLoginUrl("/booking")}>Patient Portal</Link>
              <Link to="/register">Đăng ký tài khoản</Link>
              <Link to="/news">Tin tức bệnh viện</Link>
              <Link to="/departments">Danh sách chuyên khoa</Link>
            </div>
          </div>

          <div>
            <div className="footer-title">Hỗ trợ liên hệ</div>
            <div className="footer-contact-item">Hotline: {HOTLINE_NUMBER}</div>
            <div className="footer-contact-item">Email: {CONTACT_EMAIL}</div>
            <div className="footer-contact-item">Phục vụ hỗ trợ trực tuyến tất cả các ngày trong tuần</div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>Báo Cáo Dự Án Nhóm 2 - HIPS PUBLIC PORTAL</div>
        </div>
      </div>
    </footer>
  );
}
