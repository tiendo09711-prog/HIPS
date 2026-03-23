import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

export default function AppointmentForm() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const scheduleId = params.get("scheduleId") || "";
  const departmentId = params.get("departmentId") || "";
  const staffId = params.get("staffId") || "";
  const date = params.get("date") || "";
  const startTime = params.get("startTime") || "";
  const endTime = params.get("endTime") || "";

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    reason: "",
  });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const hasSlot = Boolean(scheduleId && startTime && endTime);

  const onSubmit = async () => {
    setErr("");
    if (!form.fullName.trim()) return setErr("Vui lòng nhập họ tên");
    if (!form.phone.trim()) return setErr("Vui lòng nhập số điện thoại");
    if (!hasSlot) return setErr("Bạn chưa chọn slot. Hãy chọn ở trang Lịch khám.");

    setLoading(true);
    try {
      const payload = {
        patient: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
        },
        scheduleId,
        departmentId: departmentId || undefined,
        staffId: staffId || undefined,
        slot: { startTime, endTime },
        reason: form.reason.trim() || undefined,
      };
      const res = await publicApi.createAppointment(payload);
      const code =
        res.bookingCode ||
        res.item?.bookingCode ||
        res.item?._id ||
        res.item?.id ||
        res._id;
      navigate(`/appointment/success/${code}`);
    } catch (e) {
      setErr(e.message || "Đặt lịch thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{display:"grid", gap: 12}}>
      <Card title="Đăng ký khám online" subtitle="Tạo Appointment (public)">
        <div className="muted">
          {hasSlot ? (
            <>Slot đã chọn: <b>{date} {startTime}-{endTime}</b></>
          ) : (
            <>Bạn chưa chọn slot. Vào <Link to="/schedule" className="badge">Tra cứu lịch khám</Link> để chọn slot.</>
          )}
        </div>
      </Card>

      {err ? <Card title="Lỗi"><div style={{color:"#b00"}}>{err}</div></Card> : null}

      <Card title="Thông tin đặt lịch">
        <div className="form">
          <div>
            <label>Họ tên</label>
            <input value={form.fullName} onChange={(e) => setForm({...form, fullName: e.target.value})} placeholder="Nguyễn Văn A" />
          </div>
          <div className="row">
            <div>
              <label>Số điện thoại</label>
              <input value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} placeholder="0901xxxxxx" />
            </div>
            <div>
              <label>Email (tuỳ chọn)</label>
              <input value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} placeholder="a@gmail.com" />
            </div>
          </div>
          <div>
            <label>Lý do khám (tuỳ chọn)</label>
            <textarea rows={3} value={form.reason} onChange={(e) => setForm({...form, reason: e.target.value})} placeholder="Mô tả triệu chứng..." />
          </div>
          <div className="row" style={{justifyContent:"flex-start"}}>
            <button className="btn primary" disabled={loading} onClick={onSubmit}>
              {loading ? "Đang gửi..." : "Gửi đăng ký"}
            </button>
            <Link className="btn" to="/schedule">Chọn lại slot</Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
