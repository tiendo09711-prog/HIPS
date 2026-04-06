import React from "react";

export default function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">HIPS Admin Portal</div>
            <div className="footer-copy">Không gian quản trị trung tâm cho danh mục, nhân sự, lịch và CMS.</div>
          </div>

          <div>
            <div className="footer-title">Vận hành</div>
            <div className="footer-links">
              <span>Quản trị người dùng và khoa phòng</span>
              <span>Nhân sự, lịch khám và nội dung</span>
              <span>Theo dõi cấu hình và audit hệ thống</span>
            </div>
          </div>

          <div>
            <div className="footer-title">Bản quyền</div>
            <div className="footer-contact-item">(c) {new Date().getFullYear()} HIPS</div>
          </div>
        </div>
      </div>
    </footer>
  );
}
