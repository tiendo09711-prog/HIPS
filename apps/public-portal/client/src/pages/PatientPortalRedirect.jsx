import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { buildPatientLoginUrl } from "../auth/navigation.js";
import Card from "../components/Card.jsx";

export default function PatientPortalRedirect() {
  const location = useLocation();

  useEffect(() => {
    window.location.href = buildPatientLoginUrl(`/booking${location.search || ""}`);
  }, [location.search]);

  return (
    <Card
      title="Chuyển sang Patient Portal"
      subtitle="Đặt lịch khám và tra cứu lịch khám nay đã được bảo vệ trong khu vực riêng tư của bệnh nhân."
    >
      <div className="muted">Đang chuyển bạn đến trang đăng nhập để tiếp tục...</div>
    </Card>
  );
}
