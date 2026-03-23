import React from "react";
import Card from "../components/Card.jsx";

export default function About() {
  return (
    <Card title="Giới thiệu bệnh viện">
      <div className="muted">
        Đây là trang giới thiệu (tạm static). Bạn có thể thay bằng nội dung CMS ở giai đoạn sau.
      </div>
      <ul className="muted">
        <li>Giờ làm việc: 7:30 - 16:30 (T2-T6), sáng T7 (tuỳ lịch)</li>
        <li>Hotline: 1900-xxxx</li>
        <li>Địa chỉ: ...</li>
      </ul>
    </Card>
  );
}
