import React from "react";

export default function Footer() {
  return (
    <footer className="container footer">
      <div>© {new Date().getFullYear()} HIPS — Public Portal (demo)</div>
      <div className="muted">Cre: Đỗ Tiến</div>
    </footer>
  );
}
