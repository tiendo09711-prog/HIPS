import React from "react";
import { Link } from "react-router-dom";
import { buildPatientLoginUrl } from "../auth/navigation.js";

const HOTLINE_NUMBER = import.meta.env.VITE_HOTLINE || "0971 129 058";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "tiendo09711@gmail.com";

export default function Footer({ tenant }) {
  const hospitalName = tenant?.name || "HIPS Hospital";
  const hotlineNumber = tenant?.phone || HOTLINE_NUMBER;

  return (
    <footer className="footer-shell">
      <div className="container footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">Cong thong tin {hospitalName}</div>
            <div className="footer-copy">
              Cong thong tin benh vien danh cho nguoi dan, ho tro xem tin tuc va cac noi dung gioi thieu chung.
              Nhung nghiep vu ca nhan nhu dat lich va tra cuu lich kham duoc chuyen vao cong benh nhan rieng sau khi dang nhap.
            </div>
          </div>

          <div>
            <div className="footer-title">Lien ket nhanh</div>
            <div className="footer-links">
              <Link to={buildPatientLoginUrl("/booking")}>Dat lich kham</Link>
              <Link to="/news">Tin tuc benh vien</Link>
              <Link to="/departments">Danh sach chuyen khoa</Link>
            </div>
          </div>

          <div>
            <div className="footer-title">Ho tro lien he</div>
            <div className="footer-contact-item">Hotline: {hotlineNumber}</div>
            <div className="footer-contact-item">Email: {CONTACT_EMAIL}</div>
            {tenant?.address ? <div className="footer-contact-item">Dia chi: {tenant.address}</div> : null}
            <div className="footer-contact-item">Phuc vu ho tro truc tuyen tat ca cac ngay trong tuan</div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>Bao Cao Du An Nhom 2 - HIPS PUBLIC PORTAL</div>
        </div>
      </div>
    </footer>
  );
}
