import React from "react";
import Card from "../components/Card.jsx";

export default function Results() {
  return (
    <Card title="Tra cứu kết quả" subtitle="Yêu cầu đăng nhập">
      <div className="muted">
        Theo đặc tả Public Portal: tra cứu kết quả cần đăng nhập (SSO). Bạn sẽ làm phần này ở Patient Portal.
      </div>
      <div className="muted" style={{marginTop: 10}}>
        Gợi ý: chuyển sang trang login của hệ thống và sau đó gọi API protected.
      </div>
    </Card>
  );
}
