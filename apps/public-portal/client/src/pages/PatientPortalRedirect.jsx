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
      title="Chuyen sang cong benh nhan"
      subtitle="Dat lich kham va thao tac tai khu vuc benh nhan deu di qua man hinh dang nhap rieng."
    >
      <div className="muted">Dang chuyen ban den trang dang nhap benh nhan de tiep tuc...</div>
    </Card>
  );
}
