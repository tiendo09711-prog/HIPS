import React from "react";

export default function Footer() {
  return (
    <footer className="container footer">
      <div>© {new Date().getFullYear()} HIPS - Doctor Portal</div>
      <div className="muted">Khung đơn giản để ghép với backend Node/Express dùng chung</div>
    </footer>
  );
}
