import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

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
      } catch (e) {
        setErr(e.message || "Không lấy được thông tin lịch hẹn");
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

  if (!item) return <Card title="Đang tải..."><div className="muted">Vui lòng đợi</div></Card>;

  const billing = item.billing || null;
  const nextActionAmount = billing?.nextAction?.amount || 0;

  return (
    <Card
      title="Đặt lịch thành công"
      subtitle={`Mã đặt lịch: ${item.bookingCode || item._id}`}
      actions={[
        <Link key="a" className="btn primary" to="/schedule">Tra cứu lịch khác</Link>,
        <Link key="b" className="btn" to="/">Về trang chủ</Link>,
      ]}
    >
      <div className="muted">
        Vui lòng lưu mã <b>{item.bookingCode || item._id}</b> để tra cứu sau.
      </div>
      <div style={{ marginTop: 10 }} className="muted">
        Thông tin:
        <ul>
          <li>Ngày: {item.date || item.schedule?.date || "-"}</li>
          <li>Slot: {item.slot?.startTime}-{item.slot?.endTime}</li>
          <li>Trạng thái: {item.status}</li>
        </ul>
      </div>
      {billing ? (
        <div style={{ marginTop: 12 }} className="muted">
          <div><b>Invoice:</b> {billing.invoiceNumber || "-"}</div>
          <div><b>Tổng chi phí tạm tính:</b> {currency(billing.totalAmount, billing.currency || "VND")}</div>
          <div><b>Đặt cọc đến hạn:</b> {currency(billing.depositDue, billing.currency || "VND")}</div>
          <div><b>Còn lại sau khám:</b> {currency(billing.balanceDue, billing.currency || "VND")}</div>
          <div><b>Bước tiếp theo:</b> {nextActionAmount > 0 ? currency(nextActionAmount, billing.currency || "VND") : "Chưa có khoản đến hạn"}</div>
        </div>
      ) : null}
    </Card>
  );
}
