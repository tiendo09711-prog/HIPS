import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";
import { buildPatientPortalUrl } from "../../auth/navigation.js";

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

export default function AppointmentSuccess() {
  const { bookingCode } = useParams();
  const [item, setItem] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await publicApi.getAppointmentByCode(bookingCode);
        setItem(res.item || res);
      } catch (error) {
        setErr(error.message || "Không lấy được thông tin lịch hẹn");
      }
    })();
  }, [bookingCode]);

  if (err) {
    return (
      <Card title="Lỗi">
        <div style={{ color: "#b00" }}>{err}</div>
        <div style={{ marginTop: 10 }}>
          <Link className="btn" to="/appointment">Quay lại</Link>
        </div>
      </Card>
    );
  }

  if (!item) {
    return <Card title="Đang tải..."><div className="muted">Vui lòng đợi</div></Card>;
  }

  const billing = item.billing || null;
  const nextActionAmount = billing?.nextAction?.amount || 0;

  return (
    <Card
      title="Đăng ký tài khoản và đặt lịch thành công"
      subtitle={`Mã đặt lịch: ${item.bookingCode || item._id}`}
      actions={[
        <a key="patient" className="btn primary" href={buildPatientPortalUrl("/")}>Vào cổng bệnh nhân</a>,
        <Link key="home" className="btn" to="/">Về trang chủ</Link>,
      ]}
    >
      <div className="success-box">
        Tài khoản bệnh nhân đã được tạo bằng số điện thoại đăng ký, đồng thời lịch hẹn đã được xác nhận sau bước thanh toán mô phỏng.
      </div>

      <div className="list-rows top-gap">
        <div><strong>Mã đặt lịch:</strong> {item.bookingCode || item._id}</div>
        <div><strong>Ngày khám:</strong> {item.date || item.schedule?.date || "-"}</div>
        <div><strong>Khung giờ:</strong> {item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</div>
        <div><strong>Trạng thái:</strong> {item.status || "-"}</div>
      </div>

      {billing ? (
        <div className="record-box top-gap">
          <div><strong>Invoice:</strong> {billing.invoiceNumber || "-"}</div>
          <div><strong>Tổng chi phí tạm tính:</strong> {currency(billing.totalAmount, billing.currency || "VND")}</div>
          <div><strong>Đặt cọc đã ghi nhận:</strong> {currency(billing.depositPaid, billing.currency || "VND")}</div>
          <div><strong>Còn lại sau khám:</strong> {currency(billing.balanceDue, billing.currency || "VND")}</div>
          <div><strong>Bước tiếp theo:</strong> {nextActionAmount > 0 ? currency(nextActionAmount, billing.currency || "VND") : "Không còn khoản đến hạn"}</div>
        </div>
      ) : null}
    </Card>
  );
}
