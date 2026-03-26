import React from "react";

export default function Footer() {
  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-brand-block">
          <div className="footer-brand">HIPS Patient Portal</div>
          <div className="footer-copy">
            Giao diện patient đã được điều chỉnh theo cùng hệ màu với public portal để cảm giác sử dụng liền mạch hơn.
          </div>
        </div>

        <div className="footer-bottom">
          <div>© {new Date().getFullYear()} HIPS Hospital</div>
          <div className="muted">Hồ sơ, lịch sử khám, xét nghiệm, đơn thuốc và thanh toán</div>
        </div>
      </div>
    </footer>
  );
}
