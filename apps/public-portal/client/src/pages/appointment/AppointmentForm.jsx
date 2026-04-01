import React, { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";
import { requestOtp, verifyOtp } from "../../api/authApi.js";

function emptyOtpState() {
  return {
    requestId: "",
    code: "",
    verificationId: "",
    expiresAt: "",
    mockOtp: "",
  };
}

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
  const [otp, setOtp] = useState(emptyOtpState());
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [err, setErr] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const hasSlot = Boolean(scheduleId && startTime && endTime);

  function handlePhoneChange(value) {
    setForm((prev) => ({ ...prev, phone: value }));
    setOtp(emptyOtpState());
    setOtpMessage("");
  }

  async function handleRequestOtp() {
    setErr("");
    setOtpMessage("");
    if (!form.phone.trim()) {
      setErr("Vui long nhap so dien thoai de nhan OTP.");
      return;
    }

    setOtpLoading(true);
    try {
      const result = await requestOtp({
        phone: form.phone.trim(),
        purpose: "PUBLIC_BOOKING",
      });

      setOtp({
        requestId: result.requestId || "",
        code: "",
        verificationId: "",
        expiresAt: result.expiresAt || "",
        mockOtp: result.mockOtp || "",
      });
      setOtpMessage("OTP da duoc tao. Vui long nhap ma de xac nhan dat lich.");
    } catch (error) {
      setErr(error.message || "Khong tao duoc OTP");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setErr("");
    setOtpMessage("");
    if (!otp.requestId || !otp.code.trim()) {
      setErr("Vui long nhap OTP da nhan.");
      return;
    }

    setOtpLoading(true);
    try {
      const result = await verifyOtp({
        requestId: otp.requestId,
        phone: form.phone.trim(),
        code: otp.code.trim(),
        purpose: "PUBLIC_BOOKING",
      });

      setOtp((prev) => ({
        ...prev,
        verificationId: result.verificationId || "",
      }));
      setOtpMessage("So dien thoai da duoc xac thuc. Ban co the gui dang ky.");
    } catch (error) {
      setErr(error.message || "OTP khong hop le");
    } finally {
      setOtpLoading(false);
    }
  }

  async function onSubmit() {
    setErr("");
    if (!form.fullName.trim()) return setErr("Vui long nhap ho ten");
    if (!form.phone.trim()) return setErr("Vui long nhap so dien thoai");
    if (!hasSlot) return setErr("Ban chua chon slot. Hay quay lai trang lich kham.");
    if (!otp.verificationId) return setErr("Ban can xac thuc OTP truoc khi dat lich.");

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
        otpVerificationId: otp.verificationId,
      };
      const res = await publicApi.createAppointment(payload);
      const code = res.bookingCode || res.item?.bookingCode || res.item?._id || res.item?.id || res._id;
      navigate(`/appointment/success/${code}`);
    } catch (e) {
      setErr(e.message || "Dat lich that bai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Dang ky kham online">
        <div className="muted">
          {hasSlot ? (
            <>
              Slot da chon: <b>{date} {startTime}-{endTime}</b>
            </>
          ) : (
            <>
              Ban chua chon slot. Vao <Link to="/schedule" className="badge">Tra cuu lich kham</Link> de chon slot.
            </>
          )}
        </div>
      </Card>

      {err ? <Card title="Loi"><div style={{ color: "#b00" }}>{err}</div></Card> : null}

      <Card title="Thong tin dat lich">
        <div className="form">
          <div>
            <label>Ho ten*</label>
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="row">
            <div>
              <label>So dien thoai*</label>
              <input value={form.phone} onChange={(e) => handlePhoneChange(e.target.value)} placeholder="0901xxxxxx" />
            </div>
            <div>
              <label>Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div>
            <label>Ly do kham</label>
            <textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </div>

          <div className="record-box">
            <strong>Xac thuc so dien thoai bang OTP</strong>
            <div className="muted top-gap">
              Public booking chi duoc tao sau khi xac thuc OTP. Trong moi truong demo, ma OTP se hien ngay tren man hinh.
            </div>
            <div className="section-actions top-gap">
              <button type="button" className="btn" disabled={otpLoading || !form.phone.trim()} onClick={handleRequestOtp}>
                {otpLoading ? "Dang tao OTP..." : otp.requestId ? "Gui lai OTP" : "Nhan OTP"}
              </button>
            </div>

            {otp.requestId ? (
              <div className="grid two-grid top-gap">
                <div>
                  <label>Ma OTP</label>
                  <input value={otp.code} onChange={(e) => setOtp((prev) => ({ ...prev, code: e.target.value }))} />
                </div>
                <div className="section-actions" style={{ alignItems: "end" }}>
                  <button type="button" className="btn primary" disabled={otpLoading} onClick={handleVerifyOtp}>
                    {otpLoading ? "Dang xac thuc..." : otp.verificationId ? "Da xac thuc" : "Xac thuc OTP"}
                  </button>
                </div>
              </div>
            ) : null}

            {otp.expiresAt ? <div className="muted top-gap">Hieu luc den: {new Date(otp.expiresAt).toLocaleString("vi-VN")}</div> : null}
            {otp.mockOtp ? <div className="badge top-gap">Demo OTP: {otp.mockOtp}</div> : null}
            {otpMessage ? <div className="success-box top-gap">{otpMessage}</div> : null}
          </div>

          <div className="row" style={{ justifyContent: "flex-start" }}>
            <button className="btn primary" disabled={loading} onClick={onSubmit}>
              {loading ? "Dang gui..." : "Gui dang ky"}
            </button>
            <Link className="btn" to="/schedule">Chon lai slot</Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
