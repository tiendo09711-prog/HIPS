import React from "react";

export default function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">Khối vận hành HIPS</div>
            <div className="footer-copy">Điều phối lịch hẹn, hồ sơ và thanh toán trên một giao diện thống nhất</div>
          </div>

          <div>
            <div className="footer-title">Nghiệp vụ</div>
            <div className="footer-links">
              <span>Tiếp đón và lịch hẹn</span>
              <span>Bệnh án và cận lâm sàng</span>
              <span>Nhà thuốc và thu ngân</span>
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
