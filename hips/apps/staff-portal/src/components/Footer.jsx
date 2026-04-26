import React from "react";
import { Link } from "react-router-dom";
import { getVisibleNavItems } from "../utils/staffAccess.js";

const STAFF_FOOTER_BRAND = import.meta.env.VITE_STAFF_FOOTER_BRAND || "Cổng nhân viên HIPS";
const STAFF_FOOTER_COPY =
  import.meta.env.VITE_STAFF_FOOTER_COPY || "Điều phối lịch hẹn, hồ sơ và thanh toán trên một giao diện thống nhất";
const STAFF_FOOTER_BOTTOM = import.meta.env.VITE_STAFF_FOOTER_BOTTOM || "Báo Cáo Dự Án Nhóm 2 - HIPS STAFF PORTAL";

export default function Footer({ profile, tenant }) {
  const navItems = getVisibleNavItems(profile);
  const footerBrand = tenant?.name || STAFF_FOOTER_BRAND;

  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">{footerBrand}</div>
            <div className="footer-copy">{STAFF_FOOTER_COPY}</div>
            {tenant?.phone ? <div className="footer-copy">Hotline: {tenant.phone}</div> : null}
          </div>

          <div className="footer-business">
            <div className="footer-title">Nghiệp vụ</div>
            <div className="footer-links">
              {navItems.map((item) => (
                <Link key={item.to} to={item.to}>
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>{STAFF_FOOTER_BOTTOM}</div>
        </div>
      </div>
    </footer>
  );
}
