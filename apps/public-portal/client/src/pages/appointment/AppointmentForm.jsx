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
      setErr("Vui lòng nhập số điện thoại để nhận OTP.");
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
      setOtpMessage("OTP đã được tạo. Vui lòng nhập mã để xác nhận đặt lịch.");
    } catch (error) {
      setErr(error.message || "Không tạo được OTP");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setErr("");
    setOtpMessage("");
    if (!otp.requestId || !otp.code.trim()) {
      setErr("Vui lòng nhập OTP đã nhận.");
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
      setOtpMessage("Số điện thoại đã được xác thực. Bạn có thể gửi đăng ký.");
    } catch (error) {
      setErr(error.message || "OTP không hợp lệ");
    } finally {
      setOtpLoading(false);
    }
  }

  async function onSubmit() {
    setErr("");
    if (!form.fullName.trim()) return setErr("Vui lòng nhập họ tên");
    if (!form.phone.trim()) return setErr("Vui lòng nhập số điện thoại");
    if (!hasSlot) return setErr("Bạn chưa chọn slot. Hãy quay lại trang lịch khám.");
    if (!otp.verificationId) return setErr("Bạn cần xác thực OTP trước khi đặt lịch.");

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
      setErr(e.message || "Đặt lịch thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Đăng ký khám online">
        <div className="muted">
          {hasSlot ? (
            <>
              Slot đã chọn: <b>{date} {startTime}-{endTime}</b>
            </>
          ) : (
            <>
              Bạn chưa chọn slot. Vào <Link to="/schedule" className="badge">Tra cứu lịch khám</Link> để chọn slot.
            </>
          )}
        </div>
      </Card>

      {err ? <Card title="Lỗi"><div style={{ color: "#b00" }}>{err}</div></Card> : null}

      <Card title="Thông tin đặt lịch">
        <div className="form">
          <div>
            <label>Họ tên*</label>
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="row">
            <div>
              <label>Số điện thoại*</label>
              <input value={form.phone} onChange={(e) => handlePhoneChange(e.target.value)} placeholder="0901xxxxxx" />
            </div>
            <div>
              <label>Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div>
            <label>Lý do khám</label>
            <textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </div>

          <div className="record-box">
            <strong>Xác thực số điện thoại bằng OTP</strong>
            <div className="muted top-gap">
              Public booking chỉ được tạo sau khi xác thực OTP. Trong môi trường demo, mã OTP sẽ hiện ngay trên màn hình.
            </div>
            <div className="section-actions top-gap">
              <button type="button" className="btn" disabled={otpLoading || !form.phone.trim()} onClick={handleRequestOtp}>
                {otpLoading ? "Đang tạo OTP..." : otp.requestId ? "Gửi lại OTP" : "Nhận OTP"}
              </button>
            </div>

            {otp.requestId ? (
              <div className="grid two-grid top-gap">
                <div>
                  <label>Mã OTP</label>
                  <input value={otp.code} onChange={(e) => setOtp((prev) => ({ ...prev, code: e.target.value }))} />
                </div>
                <div className="section-actions" style={{ alignItems: "end" }}>
                  <button type="button" className="btn primary" disabled={otpLoading} onClick={handleVerifyOtp}>
                    {otpLoading ? "Đang xác thực..." : otp.verificationId ? "Đã xác thực" : "Xác thực OTP"}
                  </button>
                </div>
              </div>
            ) : null}

            {otp.expiresAt ? <div className="muted top-gap">Hiệu lực đến: {new Date(otp.expiresAt).toLocaleString("vi-VN")}</div> : null}
            {otp.mockOtp ? <div className="badge top-gap">Demo OTP: {otp.mockOtp}</div> : null}
            {otpMessage ? <div className="success-box top-gap">{otpMessage}</div> : null}
          </div>

          <div className="row" style={{ justifyContent: "flex-start" }}>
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
