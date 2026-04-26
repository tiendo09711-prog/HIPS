import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";

const BOOKING_DEPOSIT = 50000;
const RESCHEDULE_FEE = 25000;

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

export default function BookingCheckoutPage({ tenant, onCreateAppointment, onRescheduleAppointment }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [reason, setReason] = useState("");
  const [loadingMode, setLoadingMode] = useState("");
  const [error, setError] = useState("");
  const hospitalName = tenant?.name || "Bệnh viện Đa khoa PTIT";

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
      rescheduleId: params.get("rescheduleId") || "",
      changeMode: params.get("changeMode") || "",
    }),
    [params]
  );

  const isReschedule = Boolean(booking.rescheduleId);
  const hasSlot = Boolean(booking.scheduleId && booking.date && booking.startTime && booking.endTime);
  const amountToPay = isReschedule ? RESCHEDULE_FEE : BOOKING_DEPOSIT;
  const isKeepTimeDoctorChange = booking.changeMode === "doctor-only";

  async function handleConfirm(mode) {
    if (!hasSlot) {
      setError("Thiếu thông tin slot, vui lòng quay lại chọn lịch.");
      return;
    }

    setLoadingMode(mode);
    setError("");

    try {
      const payload = {
        scheduleId: booking.scheduleId,
        departmentId: booking.departmentId || undefined,
        staffId: booking.staffId || undefined,
        slot: {
          startTime: booking.startTime,
          endTime: booking.endTime,
        },
        reason: reason.trim(),
        paymentConfirmed: mode === "confirm",
      };

      const result = isReschedule
        ? await onRescheduleAppointment(booking.rescheduleId, payload)
        : await onCreateAppointment(payload);

      const code = result?.item?.bookingCode || result?.bookingCode || "";
      const query = new URLSearchParams();
      if (code) {
        query.set(isReschedule ? "rescheduled" : "created", code);
      }
      navigate(`/appointments${query.toString() ? `?${query.toString()}` : ""}`);
    } catch (err) {
      setError(err.message || (isReschedule ? "Không thể đổi lịch" : "Không thể xác nhận lịch khám"));
    } finally {
      setLoadingMode("");
    }
  }

  if (!hasSlot) {
    return (
      <Card title="Thiếu thông tin lịch khám" subtitle="Bạn cần chọn một slot trước khi sang bước xác nhận.">
        <Link className="btn primary" to={isReschedule ? `/reschedule?rescheduleId=${booking.rescheduleId}` : "/booking"}>
          Quay lại đặt lịch
        </Link>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <Card
        title={isReschedule ? "Xác nhận đổi lịch" : "Xác nhận lịch khám"}
        subtitle={
          isReschedule
            ? "Xác nhận slot mới cho lịch hẹn hiện tại và thanh toán phí đổi lịch 25.000đ."
            : "Hoàn tất bước thanh toán 50.000đ để xác nhận lịch khám của bạn."
        }
        actions={[
          <Link
            key="back"
            className="btn"
            to={isReschedule ? `/reschedule?rescheduleId=${booking.rescheduleId}` : "/booking"}
          >
            Quay lại chọn slot
          </Link>,
        ]}
      >
        {isKeepTimeDoctorChange ? (
          <div className="success-box">
            Bạn đang giữ nguyên khung giờ và đổi sang bác sĩ khác.
          </div>
        ) : null}

        <div className="booking-summary-grid">
          <div className="record-box">
            <div><strong>Ngày khám:</strong> {booking.date}</div>
            <div><strong>Khung giờ:</strong> {booking.startTime} - {booking.endTime}</div>
            <div><strong>Khoa/Phòng:</strong> {booking.departmentName || "Chưa cập nhật"}</div>
            <div><strong>Bác sĩ:</strong> {booking.staffName || "Chưa cập nhật"}</div>
          </div>

          <div className="record-box">
            <div className="payment-kicker">{isReschedule ? "Phí đổi lịch" : "Phí xác nhận lịch khám"}</div>
            <div className="payment-amount">{currency(amountToPay)}</div>
            <div className="muted">
              {isReschedule
                ? "Hệ thống chỉ đổi lịch sau khi xác nhận thanh toán và slot mới hợp lệ."
                : "Sau khi hoàn tất thanh toán, lịch khám sẽ được ghi nhận ngay."}
            </div>
          </div>
        </div>
      </Card>

      <Card
        title={isReschedule ? "Xác nhận lý do đổi lịch" : "Thông tin thanh toán"}
        subtitle={
          isReschedule
            ? "Nếu cần, bạn có thể cập nhật lại lý do khám khi đổi lịch."
            : "Quét mã hoặc xác nhận thanh toán để hoàn tất đăng ký lịch khám."
        }
      >
        <div className="payment-qr-shell">
          <MockQrCode />
          <div className="stack-md">
            <div className="list-rows">
              <div><strong>Người nhận:</strong> {hospitalName}</div>
              <div><strong>Nội dung:</strong> {isReschedule ? "Phí đổi lịch khám" : "Giữ chỗ lịch khám"}</div>
              <div><strong>Số tiền:</strong> {currency(amountToPay)}</div>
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
                onClick={() => handleConfirm("confirm")}
              >
                {loadingMode === "confirm"
                  ? (isReschedule ? "Đang đổi lịch..." : "Đang xác nhận...")
                  : (isReschedule ? "Xác nhận đổi lịch" : "Tôi đã hoàn tất thanh toán")}
              </button>
              {!isReschedule ? (
                <button
                  className="btn"
                  type="button"
                  disabled={Boolean(loadingMode)}
                  onClick={() => handleConfirm("skip")}
                >
                  {loadingMode === "skip" ? "Đang bỏ qua..." : "Bỏ qua"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
