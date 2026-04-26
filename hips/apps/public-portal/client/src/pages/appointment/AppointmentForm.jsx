import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Card from "../../components/Card.jsx";
import VietnamAdministrativeFieldset, {
  buildInitialRegistrationPlace,
} from "../../components/VietnamAdministrativeFieldset.jsx";
import { publicApi } from "../../api/publicApi.js";
import { register, requestOtp, verifyOtp } from "../../api/authApi.js";

const EXIT_WARNING_MESSAGE = "Người dùng xác nhận muốn thoát phiên làm việc, nếu thoát sẽ không đặt được lịch hẹn!";
const MOCK_DEPOSIT_AMOUNT = 50000;

function emptyOtpState() {
  return {
    requestId: "",
    code: "",
    verificationId: "",
    expiresAt: "",
    mockOtp: "",
  };
}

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

export default function AppointmentForm({ tenant }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const hospitalName = tenant?.name || "Bệnh viện Đa khoa PTIT";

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
    address: "",
    identityNo: "",
    healthInsuranceCardNumber: "",
    registrationProvinceCode: "",
    registrationWardCode: "",
    password: "",
    confirmPassword: "",
    reason: "",
  });
  const [otp, setOtp] = useState(emptyOtpState());
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [err, setErr] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [registerMessage, setRegisterMessage] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [registrationComplete, setRegistrationComplete] = useState(false);

  const hasSlot = Boolean(scheduleId && startTime && endTime);
  const otpVerified = Boolean(otp.verificationId);
  const shouldWarnOnExit = Boolean((otpVerified || registrationComplete) && !loading && !paymentLoading);

  const bookingPayload = useMemo(
    () => ({
      patient: {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        identityNo: form.identityNo.trim(),
        identityDocument: "Căn cước công dân",
        healthInsurance: {
          cardNumber: form.healthInsuranceCardNumber.trim(),
          initialRegistrationPlace: buildInitialRegistrationPlace({
            provinceCode: form.registrationProvinceCode,
            wardCode: form.registrationWardCode,
          }).fullText,
          initialRegistrationProvinceName: buildInitialRegistrationPlace({
            provinceCode: form.registrationProvinceCode,
            wardCode: form.registrationWardCode,
          }).provinceName,
          initialRegistrationWardName: buildInitialRegistrationPlace({
            provinceCode: form.registrationProvinceCode,
            wardCode: form.registrationWardCode,
          }).wardName,
        },
      },
      scheduleId,
      departmentId: departmentId || undefined,
      staffId: staffId || undefined,
      slot: { startTime, endTime },
      reason: form.reason.trim() || undefined,
      otpVerificationId: otp.verificationId,
      paymentConfirmed: true,
    }),
    [
      departmentId,
      endTime,
      form.address,
      form.email,
      form.fullName,
      form.healthInsuranceCardNumber,
      form.identityNo,
      form.phone,
      form.reason,
      form.registrationProvinceCode,
      form.registrationWardCode,
      otp.verificationId,
      scheduleId,
      staffId,
      startTime,
    ]
  );

  useEffect(() => {
    if (!shouldWarnOnExit) return undefined;

    function handleBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = EXIT_WARNING_MESSAGE;
      return EXIT_WARNING_MESSAGE;
    }

    function handleDocumentClick(event) {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;

      const href = anchor.getAttribute("href") || "";
      if (!href || href.startsWith("#")) return;

      const nextUrl = new URL(anchor.href, window.location.href);
      const currentUrl = new URL(window.location.href);
      if (nextUrl.href === currentUrl.href) return;

      if (!window.confirm(EXIT_WARNING_MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleDocumentClick, true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [shouldWarnOnExit]);

  function resetAfterIdentityChange(nextForm) {
    setForm(nextForm);
    setOtp(emptyOtpState());
    setOtpMessage("");
    setRegisterMessage("");
    setPaymentMessage("");
    setRegistrationComplete(false);
  }

  function handlePhoneChange(value) {
    resetAfterIdentityChange({ ...form, phone: value });
  }

  function handleIdentityFieldChange(field, value) {
    if (field === "phone") {
      handlePhoneChange(value);
      return;
    }

    if (registrationComplete) {
      resetAfterIdentityChange({ ...form, [field]: value });
      return;
    }

    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleProvinceChange(value) {
    const nextForm = {
      ...form,
      registrationProvinceCode: value,
      registrationWardCode: "",
    };

    if (registrationComplete) {
      resetAfterIdentityChange(nextForm);
      return;
    }

    setForm(nextForm);
  }

  function validateRequiredProfile() {
    if (!form.fullName.trim()) return "Vui lòng nhập họ tên.";
    if (!form.phone.trim()) return "Vui lòng nhập số điện thoại.";
    if (!form.email.trim()) return "Vui lòng nhập email.";
    if (!form.address.trim()) return "Vui lòng nhập địa chỉ.";
    if (!form.identityNo.trim()) return "Vui lòng nhập số CCCD.";
    if (!form.healthInsuranceCardNumber.trim()) return "Vui lòng nhập số thẻ BHYT.";
    if (!form.registrationProvinceCode || !form.registrationWardCode) {
      return "Vui lòng chọn nơi đăng ký ban đầu.";
    }
    return "";
  }

  async function handleRequestOtp() {
    const requiredMessage = validateRequiredProfile();
    setErr("");
    setOtpMessage("");

    if (requiredMessage) {
      setErr(requiredMessage);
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
      setOtpMessage("OTP đã được tạo. Vui lòng nhập mã để xác thực số điện thoại trước khi đặt mật khẩu.");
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
      setOtpMessage("Số điện thoại đã được xác thực. Vui lòng đặt mật khẩu để hoàn tất đăng ký tài khoản.");
    } catch (error) {
      setErr(error.message || "OTP không hợp lệ");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleRegisterAccount() {
    setErr("");
    setRegisterMessage("");
    const requiredMessage = validateRequiredProfile();

    if (requiredMessage) {
      setErr(requiredMessage);
      return;
    }
    if (!hasSlot) {
      setErr("Bạn chưa chọn slot. Hãy quay lại trang lịch khám.");
      return;
    }
    if (!otp.verificationId) {
      setErr("Bạn cần xác thực OTP trước khi đăng ký.");
      return;
    }
    if (!form.password) {
      setErr("Vui lòng nhập mật khẩu.");
      return;
    }
    if (!form.confirmPassword) {
      setErr("Vui lòng xác thực mật khẩu.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setErr("Xác thực mật khẩu chưa khớp.");
      return;
    }

    setRegistering(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        identityNo: form.identityNo.trim(),
        identityDocument: "Căn cước công dân",
        healthInsurance: {
          cardNumber: form.healthInsuranceCardNumber.trim(),
          initialRegistrationPlace: buildInitialRegistrationPlace({
            provinceCode: form.registrationProvinceCode,
            wardCode: form.registrationWardCode,
          }).fullText,
          initialRegistrationProvinceName: buildInitialRegistrationPlace({
            provinceCode: form.registrationProvinceCode,
            wardCode: form.registrationWardCode,
          }).provinceName,
          initialRegistrationWardName: buildInitialRegistrationPlace({
            provinceCode: form.registrationProvinceCode,
            wardCode: form.registrationWardCode,
          }).wardName,
        },
        password: form.password,
      });

      setRegistrationComplete(true);
      setRegisterMessage(`Bạn đã đăng kí tài khoản thành công với SĐT ${form.phone.trim()} là username.`);
      setPaymentMessage("Tiếp theo, vui lòng hoàn tất thanh toán để xác nhận lịch hẹn.");
    } catch (error) {
      setErr(error.message || "Đăng ký tài khoản thất bại");
    } finally {
      setRegistering(false);
    }
  }

  async function handleConfirmPayment() {
    setErr("");
    setPaymentMessage("");

    if (!registrationComplete) {
      setErr("Vui lòng đăng ký tài khoản trước khi thanh toán.");
      return;
    }

    setPaymentLoading(true);
    setLoading(true);
    try {
      const res = await publicApi.createAppointment(bookingPayload);
      const code = res.bookingCode || res.item?.bookingCode || res.item?._id || res._id;

      setPaymentMessage("Thanh toán mô phỏng thành công. Hệ thống đang xác nhận lịch hẹn...");
      navigate(`/appointment/success/${code}`);
    } catch (error) {
      setErr(error.message || "Thanh toán hoặc đặt lịch thất bại");
    } finally {
      setPaymentLoading(false);
      setLoading(false);
    }
  }

  function handleBackToSchedule(event) {
    if (shouldWarnOnExit && !window.confirm(EXIT_WARNING_MESSAGE)) {
      event.preventDefault();
    }
  }

  const accountLocked = registrationComplete;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Đặt lịch khám và đăng ký tài khoản">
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

      <Card title="Bước 1. Thông tin đăng ký và xác thực OTP">
        <div className="form">
          <div>
            <label>Họ tên*</label>
            <input
              value={form.fullName}
              onChange={(event) => handleIdentityFieldChange("fullName", event.target.value)}
              readOnly={accountLocked}
            />
          </div>
          <div className="row">
            <div>
              <label>Số điện thoại*</label>
              <input
                value={form.phone}
                onChange={(event) => handleIdentityFieldChange("phone", event.target.value)}
                placeholder="0901xxxxxx"
                readOnly={accountLocked}
              />
            </div>
            <div>
              <label>Email*</label>
              <input
                value={form.email}
                onChange={(event) => handleIdentityFieldChange("email", event.target.value)}
                readOnly={accountLocked}
              />
            </div>
          </div>
          <div>
            <label>Địa chỉ*</label>
            <textarea
              rows={3}
              value={form.address}
              onChange={(event) => handleIdentityFieldChange("address", event.target.value)}
              readOnly={accountLocked}
              placeholder="Số nhà, đường, thôn/ấp..."
            />
          </div>
          <div className="row">
            <div>
              <label>Số CCCD*</label>
              <input
                value={form.identityNo}
                inputMode="numeric"
                maxLength={12}
                onChange={(event) => handleIdentityFieldChange("identityNo", event.target.value)}
                readOnly={accountLocked}
                placeholder="Nhập đầy đủ số CCCD"
              />
            </div>
            <div>
              <label>Số thẻ BHYT*</label>
              <input
                value={form.healthInsuranceCardNumber}
                onChange={(event) => handleIdentityFieldChange("healthInsuranceCardNumber", event.target.value)}
                readOnly={accountLocked}
              />
            </div>
          </div>
          <VietnamAdministrativeFieldset
            provinceCode={form.registrationProvinceCode}
            wardCode={form.registrationWardCode}
            disabled={accountLocked}
            onProvinceChange={handleProvinceChange}
            onWardChange={(value) => handleIdentityFieldChange("registrationWardCode", value)}
          />
          <div>
            <label>Lý do khám</label>
            <textarea rows={3} value={form.reason} onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))} />
          </div>

          <div className="record-box">
            <strong>Xác thực số điện thoại bằng OTP</strong>
            <div className="muted top-gap">
              Sau khi nhập đủ họ tên, số điện thoại và email, vui lòng xác thực OTP trước khi đặt mật khẩu và đăng ký tài khoản.
            </div>
            <div className="section-actions top-gap">
              <button type="button" className="btn" disabled={otpLoading || accountLocked} onClick={handleRequestOtp}>
                {otpLoading ? "Đang tạo OTP..." : otp.requestId ? "Gửi lại OTP" : "Nhận OTP"}
              </button>
            </div>

            {otp.requestId ? (
              <div className="grid two-grid top-gap">
                <div>
                  <label>Mã OTP</label>
                  <input
                    value={otp.code}
                    onChange={(event) => setOtp((prev) => ({ ...prev, code: event.target.value }))}
                    readOnly={accountLocked}
                  />
                </div>
                <div className="section-actions" style={{ alignItems: "end" }}>
                  <button type="button" className="btn primary" disabled={otpLoading || accountLocked} onClick={handleVerifyOtp}>
                    {otpLoading ? "Đang xác thực..." : otpVerified ? "Đã xác thực" : "Xác thực OTP"}
                  </button>
                </div>
              </div>
            ) : null}

            {otpVerified ? (
              <div className="grid two-grid top-gap">
                <div>
                  <label>Nhập mật khẩu*</label>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                    readOnly={accountLocked}
                  />
                </div>
                <div>
                  <label>Xác thực mật khẩu*</label>
                  <input
                    type="password"
                    value={form.confirmPassword}
                    onChange={(event) => setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                    readOnly={accountLocked}
                  />
                </div>
              </div>
            ) : null}

            {otp.expiresAt ? <div className="muted top-gap">Hiệu lực đến: {new Date(otp.expiresAt).toLocaleString("vi-VN")}</div> : null}
            {otp.mockOtp ? <div className="badge top-gap">Mã xác thực: {otp.mockOtp}</div> : null}
            {otpMessage ? <div className="success-box top-gap">{otpMessage}</div> : null}
          </div>

          {registerMessage ? <div className="success-box">{registerMessage}</div> : null}

          <div className="row" style={{ justifyContent: "flex-start" }}>
            <button className="btn primary" disabled={registering || registrationComplete} onClick={handleRegisterAccount}>
              {registering ? "Đang đăng ký..." : registrationComplete ? "Đã đăng ký tài khoản" : "Gửi đăng ký"}
            </button>
            <Link className="btn" to="/schedule" onClick={handleBackToSchedule}>Chọn lại slot</Link>
          </div>
        </div>
      </Card>

      {registrationComplete ? (
        <Card
          title="Bước 2. Thanh toán lịch hẹn"
          subtitle="Bước này đang mô phỏng QR thanh toán. Chỉ sau khi xác nhận thanh toán thành công thì lịch hẹn mới được tạo."
        >
          <div className="payment-qr-shell">
            <MockQrCode />
            <div className="stack-md">
              <div className="list-rows">
                <div><strong>Người nhận:</strong> {hospitalName}</div>
                <div><strong>Nội dung:</strong> Thanh toán đặt cọc lịch khám</div>
                <div><strong>Số tiền:</strong> {currency(MOCK_DEPOSIT_AMOUNT)}</div>
                <div><strong>Username patient:</strong> {form.phone.trim()}</div>
              </div>

              {paymentMessage ? <div className="success-box">{paymentMessage}</div> : null}

              <div className="muted">
                Nếu thoát khỏi phiên ở bước này, tài khoản vẫn được lưu nhưng phiên đặt lịch hiện tại sẽ bị hủy và bạn sẽ không giữ được slot đang chọn.
              </div>

              <div className="stack-sm">
                <button
                  className="btn primary"
                  type="button"
                  disabled={paymentLoading || loading}
                  onClick={handleConfirmPayment}
                >
                  {paymentLoading ? "Đang xác nhận thanh toán..." : "Tôi đã thanh toán thành công"}
                </button>
              </div>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
