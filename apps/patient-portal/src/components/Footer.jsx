import React from "react";

export default function Footer() {
  return (
    <footer className="container footer">
      <div>© {new Date().getFullYear()} HIPS — Patient Portal</div>
      <div className="muted">Khung đơn giản để ghép cùng backend server dùng chung</div>
    </footer>
  );
}
