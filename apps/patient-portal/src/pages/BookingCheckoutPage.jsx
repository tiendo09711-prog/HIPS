import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

function MockQrCode() {
  const cells = [
    "111111001010111111",
    "100001101010100001",
    "101101001010101101",
    "101101111010101101",
    "101101001110101101",
    "100001001000100001",
    "111111101010111111",
    "000000000000000000",
    "111011101110100010",
    "001000001001001110",
    "111010111101111010",
    "100011000111001000",
    "001110111000101110",
    "000000000000000000",
    "111111001101100010",
    "100001100100011100",
    "101101001111010010",
    "100001110001011110",
    "111111001101000100",
  ];

  return (
    <div className="mock-qr" aria-hidden="true">
      {cells.join("").split("").map((cell, index) => (
        <span key={index} className={`mock-qr-cell${cell === "1" ? " active" : ""}`} />
      ))}
    </div>
  );
}

export default function BookingCheckoutPage({ onCreateAppointment }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [reason, setReason] = useState("");
  const [loadingMode, setLoadingMode] = useState("");
  const [error, setError] = useState("");

  const booking = useMemo(
    () => ({
      scheduleId: params.get("scheduleId") || "",
      departmentId: params.get("departmentId") || "",
      departmentName: params.get("departmentName") || "",
      staffId: params.get("staffId") || "",
      staffName: params.get("staffName") || "",
      date: params.get("date") || "",
      startTime: params.get("startTime") || "",
      endTime: params.get("endTime") || "",
    }),
    [params]
  );

  const hasSlot = Boolean(booking.scheduleId && booking.date && booking.startTime && booking.endTime);

  async function handleConfirm(mode) {
    if (!hasSlot) {
      setError("Thiếu thông tin slot, vui lòng quay lại chọn lịch.");
      return;
    }

    setLoadingMode(mode);
    setError("");

    try {
      const result = await onCreateAppointment({
        scheduleId: booking.scheduleId,
        departmentId: booking.departmentId || undefined,
        staffId: booking.staffId || undefined,
        slot: {
          startTime: booking.startTime,
          endTime: booking.endTime,
        },
        reason: reason.trim(),
      });

      const code = result?.item?.bookingCode || result?.bookingCode || "";
      navigate(`/appointments${code ? `?created=${encodeURIComponent(code)}` : ""}`);
    } catch (err) {
      setError(err.message || "Không thể xác nhận giữ chỗ");
    } finally {
      setLoadingMode("");
    }
  }

  if (!hasSlot) {
    return (
      <Card title="Thiếu thông tin đặt chỗ" subtitle="Bạn cần chọn một slot trước khi sang bước thanh toán.">
        <Link className="btn primary" to="/booking">Quay lại đặt lịch</Link>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <Card
        title="Thanh toán giữ chỗ"
        subtitle="Giữ chỗ 100.000 VND trước khi xác nhận lịch khám trong Patient Portal."
        actions={[<Link key="back" className="btn" to="/booking">Quay lại chọn slot</Link>]}
      >
        <div className="booking-summary-grid">
          <div className="record-box">
            <div><strong>Ngày khám:</strong> {booking.date}</div>
            <div><strong>Khung giờ:</strong> {booking.startTime} - {booking.endTime}</div>
            <div><strong>Khoa/Phòng:</strong> {booking.departmentName || "Chưa cập nhật"}</div>
            <div><strong>Bác sĩ:</strong> {booking.staffName || "Chưa cập nhật"}</div>
          </div>

          <div className="record-box">
            <div className="payment-kicker">Phí giữ chỗ mặc định</div>
            <div className="payment-amount">{currency(100000)}</div>
            <div className="muted">Sau khi mô phỏng thanh toán thành công, lịch hẹn sẽ được ghi nhận ngay.</div>
          </div>
        </div>
      </Card>

      <Card title="Mã QR thanh toán" subtitle="Mã QR giả lập để minh họa bước thanh toán trước khi đặt lịch.">
        <div className="payment-qr-shell">
          <MockQrCode />
          <div className="stack-md">
            <div className="list-rows">
              <div><strong>Người nhận:</strong> HIPS Hospital</div>
              <div><strong>Nội dung:</strong> Giữ chỗ lịch khám</div>
              <div><strong>Số tiền:</strong> {currency(100000)}</div>
            </div>

            <div>
              <label>Lý do khám</label>
              <textarea
                rows="4"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Mô tả ngắn triệu chứng hoặc nhu cầu khám..."
              />
            </div>

            {error ? <div className="error-box">{error}</div> : null}

            <div className="stack-sm">
              <button
                className="btn primary"
                type="button"
                disabled={Boolean(loadingMode)}
                onClick={() => handleConfirm("paid")}
              >
                {loadingMode === "paid" ? "Đang xác nhận..." : "Tôi đã thanh toán giữ chỗ"}
              </button>
              <button
                className="btn"
                type="button"
                disabled={Boolean(loadingMode)}
                onClick={() => handleConfirm("skip")}
              >
                {loadingMode === "skip" ? "Đang bỏ qua..." : "Skip"}
              </button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
