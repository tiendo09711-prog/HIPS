import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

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

  if (err) return <Card title="Lỗi"><div style={{color:"#b00"}}>{err}</div><div style={{marginTop:10}}><Link className="btn" to="/appointment">Quay lại</Link></div></Card>;
  if (!item) return <Card title="Đang tải..."><div className="muted">Vui lòng đợi</div></Card>;

  return (
    <Card
      title="Đặt lịch thành công ✅"
      subtitle={`Mã đặt lịch: ${item.bookingCode || item._id}`}
      actions={[
        <Link key="a" className="btn primary" to="/schedule">Tra cứu lịch khác</Link>,
        <Link key="b" className="btn" to="/">Về trang chủ</Link>,
      ]}
    >
      <div className="muted">
        Vui lòng lưu mã <b>{item.bookingCode || item._id}</b> để tra cứu sau.
      </div>
      <div style={{marginTop: 10}} className="muted">
        Thông tin:
        <ul>
          <li>Ngày: {item.date || item.schedule?.date || "—"}</li>
          <li>Slot: {item.slot?.startTime}-{item.slot?.endTime}</li>
          <li>Trạng thái: {item.status}</li>
        </ul>
      </div>
    </Card>
  );
}
