import React from "react";
import { Link } from "react-router-dom";
import Card from "./../components/Card.jsx";

export default function NotFound() {
  return (
    <Card title="404 - Không tìm thấy trang" actions={[<Link key="a" className="btn" to="/">Về trang chủ</Link>]}>
      <div className="muted">Đường dẫn không tồn tại.</div>
    </Card>
  );
}
