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

export default function BookingCheckoutPage({ onCreateAppointment, onRescheduleAppointment }) {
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
      setError("Thieu thong tin slot, vui long quay lai chon lich.");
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
      setError(err.message || (isReschedule ? "Khong the doi lich" : "Khong the xac nhan giu cho"));
    } finally {
      setLoadingMode("");
    }
  }

  if (!hasSlot) {
    return (
      <Card title="Thieu thong tin dat cho" subtitle="Ban can chon mot slot truoc khi sang buoc xac nhan.">
        <Link className="btn primary" to={isReschedule ? `/booking?rescheduleId=${booking.rescheduleId}` : "/booking"}>
          Quay lai dat lich
        </Link>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <Card
        title={isReschedule ? "Xac nhan doi lich" : "Thanh toan giu cho"}
        subtitle={
          isReschedule
            ? "Xac nhan slot moi cho lich hen hien tai va thanh toan phi doi lich 25.000d."
            : "Giu cho 50.000d truoc khi xac nhan lich kham trong Patient Portal."
        }
        actions={[
          <Link
            key="back"
            className="btn"
            to={isReschedule ? `/booking?rescheduleId=${booking.rescheduleId}` : "/booking"}
          >
            Quay lai chon slot
          </Link>,
        ]}
      >
        {isKeepTimeDoctorChange ? (
          <div className="success-box">
            Ban dang giu nguyen khung gio va doi sang bac si khac.
          </div>
        ) : null}

        <div className="booking-summary-grid">
          <div className="record-box">
            <div><strong>Ngay kham:</strong> {booking.date}</div>
            <div><strong>Khung gio:</strong> {booking.startTime} - {booking.endTime}</div>
            <div><strong>Khoa/Phong:</strong> {booking.departmentName || "Chua cap nhat"}</div>
            <div><strong>Bac si:</strong> {booking.staffName || "Chua cap nhat"}</div>
          </div>

          <div className="record-box">
            <div className="payment-kicker">{isReschedule ? "Phi doi lich" : "Phi giu cho mac dinh"}</div>
            <div className="payment-amount">{currency(amountToPay)}</div>
            <div className="muted">
              {isReschedule
                ? "He thong chi doi lich sau khi xac nhan thanh toan va slot moi hop le."
                : "Sau khi mo phong thanh toan thanh cong, lich hen se duoc ghi nhan ngay."}
            </div>
          </div>
        </div>
      </Card>

      <Card
        title={isReschedule ? "Xac nhan ly do doi lich" : "Ma QR thanh toan"}
        subtitle={
          isReschedule
            ? "Neu can, ban co the cap nhat lai ly do kham khi doi lich."
            : "Ma QR gia lap de minh hoa buoc thanh toan truoc khi dat lich."
        }
      >
        <div className="payment-qr-shell">
          <MockQrCode />
          <div className="stack-md">
            <div className="list-rows">
              <div><strong>Nguoi nhan:</strong> HIPS Hospital</div>
              <div><strong>Noi dung:</strong> {isReschedule ? "Phi doi lich kham" : "Giu cho lich kham"}</div>
              <div><strong>So tien:</strong> {currency(amountToPay)}</div>
            </div>

            <div>
              <label>Ly do kham</label>
              <textarea
                rows="4"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Mo ta ngan trieu chung hoac nhu cau kham..."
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
                  ? (isReschedule ? "Dang doi lich..." : "Dang xac nhan...")
                  : (isReschedule ? "Xac nhan doi lich" : "Toi da thanh toan giu cho")}
              </button>
              {!isReschedule ? (
                <button
                  className="btn"
                  type="button"
                  disabled={Boolean(loadingMode)}
                  onClick={() => handleConfirm("skip")}
                >
                  {loadingMode === "skip" ? "Dang bo qua..." : "Bo qua"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
