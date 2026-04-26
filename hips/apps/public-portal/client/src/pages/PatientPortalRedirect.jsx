import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { buildPatientLoginUrl } from "../auth/navigation.js";
import Card from "../components/Card.jsx";

export default function PatientPortalRedirect({ targetPath = "" }) {
  const location = useLocation();

  useEffect(() => {
    let nextTarget = targetPath;

    if (!nextTarget) {
      const params = new URLSearchParams(location.search || "");
      const hasSelectedSlot = params.get("scheduleId") && params.get("startTime") && params.get("endTime");
      nextTarget = hasSelectedSlot ? `/booking/checkout${location.search || ""}` : `/booking${location.search || ""}`;
    }

    window.location.href = buildPatientLoginUrl(nextTarget);
  }, [location.search, targetPath]);

  return (
    <Card
      title="Chuyển sang cổng bệnh nhân"
      subtitle="Đặt lịch khám và thao tác tại khu vực bệnh nhân đều đi qua màn hình đăng nhập riêng."
    >
      <div className="muted">Đang chuyển bạn đến trang đăng nhập bệnh nhân để tiếp tục...</div>
    </Card>
  );
}
