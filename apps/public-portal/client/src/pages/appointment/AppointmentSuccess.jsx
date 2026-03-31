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
        setErr(e.message || "Khong lay duoc thong tin lich hen");
      }
    })();
  }, [bookingCode]);

  if (err) {
    return (
      <Card title="Loi">
        <div style={{ color: "#b00" }}>{err}</div>
        <div style={{ marginTop: 10 }}>
          <Link className="btn" to="/appointment">Quay lai</Link>
        </div>
      </Card>
    );
  }

  if (!item) return <Card title="Dang tai..."><div className="muted">Vui long doi</div></Card>;

  const billing = item.billing || null;
  const nextActionAmount = billing?.nextAction?.amount || 0;

  return (
    <Card
      title="Dat lich thanh cong"
      subtitle={`Ma dat lich: ${item.bookingCode || item._id}`}
      actions={[
        <Link key="a" className="btn primary" to="/schedule">Tra cuu lich khac</Link>,
        <Link key="b" className="btn" to="/">Ve trang chu</Link>,
      ]}
    >
      <div className="muted">
        Vui long luu ma <b>{item.bookingCode || item._id}</b> de tra cuu sau.
      </div>
      <div style={{ marginTop: 10 }} className="muted">
        Thong tin:
        <ul>
          <li>Ngay: {item.date || item.schedule?.date || "-"}</li>
          <li>Slot: {item.slot?.startTime}-{item.slot?.endTime}</li>
          <li>Trang thai: {item.status}</li>
        </ul>
      </div>
      {billing ? (
        <div style={{ marginTop: 12 }} className="muted">
          <div><b>Invoice:</b> {billing.invoiceNumber || "-"}</div>
          <div><b>Tong chi phi tam tinh:</b> {currency(billing.totalAmount, billing.currency || "VND")}</div>
          <div><b>Dat coc den han:</b> {currency(billing.depositDue, billing.currency || "VND")}</div>
          <div><b>Con lai sau kham:</b> {currency(billing.balanceDue, billing.currency || "VND")}</div>
          <div><b>Buoc tiep theo:</b> {nextActionAmount > 0 ? currency(nextActionAmount, billing.currency || "VND") : "Chua co khoan den han"}</div>
        </div>
      ) : null}
    </Card>
  );
}
