import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthShell from "../../components/AuthShell.jsx";
import VietnamAdministrativeFieldset, {
  getProvinceOptions,
  getWardOptions,
} from "../../components/VietnamAdministrativeFieldset.jsx";
import {
  checkRegistrationAvailability,
  checkUsernameAvailability,
  register,
  requestOtp,
  verifyOtp,
} from "../../api/authApi.js";
import { translateAuthMessage } from "../../auth/messages.js";
import { normalizeNextPath } from "../../auth/nextPath.js";

const REGISTER_STEPS = [
  { id: 0, label: "Thông tin cá nhân" },
  { id: 1, label: "Địa chỉ hiện tại" },
  { id: 2, label: "Tài khoản" },
  { id: 3, label: "Xác thực OTP" },
];

function emptyForm() {
  return {
    fullName: "",
    identityNo: "",
    phone: "",
    dob: "",
    gender: "",
    address: "",
    healthInsuranceCardNumber: "",
    currentResidenceProvinceCode: "",
    currentResidenceWardCode: "",
    currentResidenceHouseNumber: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  };
}

function maskPhone(phone) {
  const cleaned = String(phone || "").trim();
  if (cleaned.length < 4) return cleaned;
  return `${cleaned.slice(0, 3)}****${cleaned.slice(-3)}`;
}

function buildCurrentResidence(form) {
  const province = getProvinceOptions().find((item) => item.Code === form.currentResidenceProvinceCode);
  const ward = getWardOptions(form.currentResidenceProvinceCode).find((item) => item.Code === form.currentResidenceWardCode);

  return {
    provinceCode: province?.Code || "",
    provinceName: province?.FullName || "",
    wardCode: ward?.Code || "",
    wardName: ward?.FullName || "",
    houseNumber: form.currentResidenceHouseNumber.trim(),
  };
}

function EyeButton({ visible, onClick }) {
  return (
    <button
      type="button"
      className="auth-input-action"
      onClick={onClick}
      aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
    >
      {visible ? "Ẩn" : "Hiện"}
    </button>
  );
}

function OtpDigitInput({ id, value, onChange, onKeyDown, disabled = false }) {
  return (
    <input
      id={id}
      className="otp-digit-input"
      value={value}
      onChange={onChange}
      onKeyDown={onKeyDown}
      inputMode="numeric"
      maxLength={1}
      disabled={disabled}
    />
  );
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function formatIsoDobForInput(value) {
  const normalized = String(value || "").trim();
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatDobInput(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function buildDobValue(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length !== 8) return "";

  const normalizedDay = Number(digits.slice(0, 2));
  const normalizedMonth = Number(digits.slice(2, 4));
  const normalizedYear = Number(digits.slice(4, 8));
  const candidate = `${String(normalizedYear).padStart(4, "0")}-${String(normalizedMonth).padStart(2, "0")}-${String(normalizedDay).padStart(2, "0")}`;
  const date = new Date(normalizedYear, normalizedMonth - 1, normalizedDay);

  if (Number.isNaN(date.getTime())) return "";
  if (
    date.getFullYear() !== normalizedYear ||
    date.getMonth() !== normalizedMonth - 1 ||
    date.getDate() !== normalizedDay
  ) {
    return "";
  }

  return candidate;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => emptyForm());
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dobInput, setDobInput] = useState(() => formatIsoDobForInput(""));
  const [otpState, setOtpState] = useState({
    requestId: "",
    verificationId: "",
    mockOtp: "",
    expiresAt: "",
    digits: Array.from({ length: 6 }, () => ""),
  });
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [usernameState, setUsernameState] = useState({
    status: "idle",
    message: "",
  });
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const otpAutoSubmitRef = useRef("");

  const nextPath = normalizeNextPath(searchParams.get("next"), "/");
  const otpCode = otpState.digits.join("");
  const isOtpExpired =
    step === 3 &&
    Boolean(otpState.requestId) &&
    Boolean(otpState.expiresAt) &&
    new Date(otpState.expiresAt).getTime() <= Date.now();
  const loginLink = useMemo(() => {
    const next = new URLSearchParams();
    if (nextPath && nextPath !== "/") next.set("next", nextPath);
    return `/auth/login${next.toString() ? `?${next.toString()}` : ""}`;
  }, [nextPath]);

  useEffect(() => {
    if (!otpState.expiresAt) {
      setOtpSecondsLeft(0);
      return undefined;
    }

    function syncCountdown() {
      const remain = Math.max(Math.ceil((new Date(otpState.expiresAt).getTime() - Date.now()) / 1000), 0);
      setOtpSecondsLeft(remain);
    }

    syncCountdown();
    const timer = window.setInterval(syncCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [otpState.expiresAt]);

  useEffect(() => {
    if (!isOtpExpired) return;

    setOtpState((prev) => ({
      ...prev,
      requestId: "",
      verificationId: "",
      mockOtp: "",
      expiresAt: "",
      digits: Array.from({ length: 6 }, () => ""),
    }));
    otpAutoSubmitRef.current = "";
    setError("OTP đã hết hạn. Vui lòng gửi OTP mới.");
  }, [isOtpExpired]);

  function validatePersonalStep() {
    if (!form.fullName.trim()) return "Vui lòng nhập họ và tên.";
    if (!form.identityNo.trim()) return "Vui lòng nhập số CCCD.";
    if (!/^\d{12}$/.test(form.identityNo.trim())) return "Số CCCD phải gồm 12 chữ số.";
    if (!form.phone.trim()) return "Vui lòng nhập số điện thoại.";
    if (!/^\d{10}$/.test(form.phone.trim())) return "Số điện thoại phải gồm 10 chữ số.";
    if (!dobInput.trim()) return "Vui lòng nhập ngày sinh.";
    if (!form.dob) return "Ngày sinh không hợp lệ.";
    if (new Date(`${form.dob}T00:00:00`).getTime() > Date.now()) return "Ngày sinh không được lớn hơn hôm nay.";
    if (!form.gender) return "Vui lòng chọn giới tính.";
    if (!form.address.trim()) return "Vui lòng nhập địa chỉ thường trú.";
    if (!form.healthInsuranceCardNumber.trim()) return "Vui lòng nhập số bảo hiểm.";
    return "";
  }

  function handleDobInputChange(value) {
    const formattedValue = formatDobInput(value);
    setDobInput(formattedValue);
    setForm((prev) => ({
      ...prev,
      dob: buildDobValue(formattedValue),
    }));
  }

  function validateResidenceStep() {
    if (!form.currentResidenceProvinceCode) return "Vui lòng chọn tỉnh/thành phố hiện tại.";
    if (!form.currentResidenceWardCode) return "Vui lòng chọn xã/phường hiện tại.";
    if (!form.currentResidenceHouseNumber.trim()) return "Vui lòng nhập số nhà hoặc địa chỉ chi tiết.";
    return "";
  }

  function validateAccountStep() {
    if (!form.username.trim()) return "Vui lòng nhập tên đăng nhập.";
    if (!form.email.trim()) return "Vui lòng nhập email.";
    if (!isValidEmail(form.email)) return "Email không đúng định dạng.";
    if (!form.password) return "Vui lòng nhập mật khẩu.";
    if (form.password.length < 6) return "Mật khẩu phải có ít nhất 6 ký tự.";
    if (!form.confirmPassword) return "Vui lòng xác nhận mật khẩu.";
    if (form.password !== form.confirmPassword) return "Xác nhận mật khẩu chưa khớp.";
    if (usernameState.status === "unavailable") return usernameState.message || "Tên đăng nhập đã tồn tại.";
    return "";
  }

  async function validatePersonalStepAvailability() {
    const result = await checkRegistrationAvailability({
      phone: form.phone.trim(),
      identityNo: form.identityNo.trim(),
    });

    if (!result?.available) {
      return translateAuthMessage(result?.message, "Số điện thoại hoặc CCCD không hợp lệ.");
    }

    return "";
  }

  async function validateAccountStepAvailability() {
    const availability = await checkRegistrationAvailability({
      email: form.email.trim(),
      phone: form.phone.trim(),
      identityNo: form.identityNo.trim(),
      username: form.username.trim(),
    });

    if (!availability?.available) {
      return translateAuthMessage(availability?.message, "Thông tin đăng ký không hợp lệ.");
    }

    return "";
  }

  async function ensureUsernameAvailable() {
    const username = form.username.trim();
    if (!username) return false;

    setUsernameState({ status: "checking", message: "Đang kiểm tra tên đăng nhập..." });

    try {
      const result = await checkUsernameAvailability(username);
      setForm((prev) => ({ ...prev, username: result.normalizedUsername || prev.username.trim().toLowerCase() }));
      setUsernameState({
        status: result.available ? "available" : "unavailable",
        message: translateAuthMessage(result.message, ""),
      });
      return Boolean(result.available);
    } catch (err) {
      setUsernameState({
        status: "unavailable",
        message: translateAuthMessage(err.message, "Không kiểm tra được tên đăng nhập."),
      });
      return false;
    }
  }

  async function goNext() {
    const validators = [validatePersonalStep, validateResidenceStep];
    const message = validators[step]?.();
    if (message) {
      setError(message);
      return;
    }

    if (step === 0) {
      setLoading(true);
      try {
        const availabilityMessage = await validatePersonalStepAvailability();
        if (availabilityMessage) {
          setError(availabilityMessage);
          return;
        }
      } catch (err) {
        setError(translateAuthMessage(err.message, "Không kiểm tra được số điện thoại và CCCD."));
        return;
      } finally {
        setLoading(false);
      }
    }

    setError("");
    setStep((prev) => Math.min(prev + 1, 3));
  }

  function goBack() {
    setError("");
    setStep((prev) => Math.max(prev - 1, 0));
  }

  async function handlePrepareOtp() {
    const personalMessage = validatePersonalStep();
    const residenceMessage = validateResidenceStep();
    const accountMessage = validateAccountStep();
    const firstError = personalMessage || residenceMessage || accountMessage;

    if (firstError) {
      setError(firstError);
      return;
    }

    const usernameAvailable = await ensureUsernameAvailable();
    if (!usernameAvailable) {
      setError("Tên đăng nhập chưa sẵn sàng để sử dụng.");
      return;
    }

    try {
      const availabilityMessage = await validateAccountStepAvailability();
      if (availabilityMessage) {
        setError(availabilityMessage);
        return;
      }
    } catch (err) {
      setError(translateAuthMessage(err.message, "Không kiểm tra được thông tin đăng ký."));
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await requestOtp({
        phone: form.phone.trim(),
        purpose: "PATIENT_REGISTER",
        meta: {
          channel: "PATIENT_PORTAL",
          username: form.username.trim(),
        },
      });

      setOtpState({
        requestId: result.requestId || "",
        verificationId: "",
        mockOtp: result.mockOtp || "",
        expiresAt: result.expiresAt || "",
        digits: Array.from({ length: 6 }, () => ""),
      });
      otpAutoSubmitRef.current = "";
      setStep(3);
    } catch (err) {
      setError(translateAuthMessage(err.message, "Không tạo được OTP xác thực."));
    } finally {
      setLoading(false);
    }
  }

  function handleOtpDigitChange(index, value) {
    const nextValue = String(value || "").replace(/\D/g, "").slice(-1);
    setOtpState((prev) => {
      const nextDigits = [...prev.digits];
      nextDigits[index] = nextValue;
      return {
        ...prev,
        digits: nextDigits,
      };
    });
    otpAutoSubmitRef.current = "";

    if (nextValue) {
      const nextInput = document.getElementById(`otp-digit-${index + 1}`);
      nextInput?.focus();
    }
  }

  function handleOtpKeyDown(index, event) {
    if (event.key === "Backspace" && !otpState.digits[index] && index > 0) {
      const previousInput = document.getElementById(`otp-digit-${index - 1}`);
      previousInput?.focus();
    }
  }

  async function submitOtpAndRegister() {
    setError("");

    if (!otpState.requestId) {
      throw new Error("OTP chưa được tạo. Vui lòng gửi OTP mới.");
    }

    if (otpSecondsLeft <= 0) {
      throw new Error("OTP đã hết hạn. Vui lòng gửi OTP mới.");
    }

    if (otpCode.length !== 6) {
      throw new Error("Vui lòng nhập đầy đủ 6 số OTP.");
    }

    const otpResult = await verifyOtp({
      requestId: otpState.requestId,
      phone: form.phone.trim(),
      code: otpCode,
      purpose: "PATIENT_REGISTER",
    });

    await register({
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      identityNo: form.identityNo.trim(),
      identityDocument: "Căn cước công dân",
      healthInsurance: {
        cardNumber: form.healthInsuranceCardNumber.trim(),
      },
      gender: form.gender,
      dob: form.dob,
      currentResidence: buildCurrentResidence(form),
      username: form.username.trim(),
      password: form.password,
      otpVerificationId: otpResult.verificationId,
    });

    const next = new URLSearchParams();
    next.set("registered", "1");
    next.set("username", form.username.trim());
    if (nextPath && nextPath !== "/") next.set("next", nextPath);
    navigate(`/auth/login?${next.toString()}`, { replace: true });
  }

  async function handleCompleteRegistration(event) {
    event?.preventDefault();
    setOtpSubmitting(true);
    try {
      await submitOtpAndRegister();
    } catch (err) {
      setError(translateAuthMessage(err.message, "Không thể hoàn tất đăng ký."));
    } finally {
      setOtpSubmitting(false);
    }
  }

  async function handleUsernameBlur() {
    if (!form.username.trim()) return;
    await ensureUsernameAvailable();
  }

  async function handleResendOtp() {
    setError("");
    await handlePrepareOtp();
  }

  useEffect(() => {
    if (step !== 3) return;
    if (otpCode.length !== 6) return;
    if (!otpState.requestId || otpSubmitting || loading || otpSecondsLeft <= 0) return;
    if (otpAutoSubmitRef.current === otpCode) return;

    otpAutoSubmitRef.current = otpCode;
    handleCompleteRegistration();
  }, [loading, otpCode, otpSecondsLeft, otpState.requestId, otpSubmitting, step]);

  const currentResidenceText = useMemo(() => {
    const currentResidence = buildCurrentResidence(form);
    return [currentResidence.houseNumber, currentResidence.wardName, currentResidence.provinceName]
      .filter(Boolean)
      .join(", ");
  }, [form]);

  return (
    <AuthShell
      title="Tạo tài khoản bệnh nhân"
     footer={<Link to={loginLink}>Đã có tài khoản</Link>}
    >
      {error ? <div className="error-box auth-notice">{error}</div> : null}

      <div className="register-stepper">
        {REGISTER_STEPS.map((item) => {
          const isCompleted = item.id < step;
          const isActive = item.id === step;

          return (
            <div
              key={item.id}
              className={`register-stepper-item${isCompleted ? " completed" : ""}${isActive ? " active" : ""}`}
            >
              <span className="register-stepper-badge">{isCompleted ? "OK" : item.id + 1}</span>
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>

      {step === 0 ? (
        <div className="auth-form">
          <div className="grid two-grid">
            <div className="auth-field">
              <label>Họ và tên</label>
              <div className="auth-input-shell">
                <input
                  value={form.fullName}
                  onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))}
                  placeholder="Nhập họ và tên"
                />
              </div>
            </div>

            <div className="auth-field">
              <label>Số CCCD</label>
              <div className="auth-input-shell">
                <input
                  value={form.identityNo}
                  onChange={(event) => setForm((prev) => ({ ...prev, identityNo: event.target.value }))}
                  placeholder="Nhập số CCCD"
                  inputMode="numeric"
                  maxLength={12}
                />
              </div>
            </div>

            <div className="auth-field">
              <label>Số điện thoại</label>
              <div className="auth-input-shell">
                <input
                  value={form.phone}
                  onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                  placeholder="Nhập số điện thoại"
                  inputMode="tel"
                  maxLength={10}
                />
              </div>
            </div>

            <div className="auth-field">
              <label>Ngày sinh</label>
              <div className="auth-input-shell">
                <input
                  value={dobInput}
                  onChange={(event) => handleDobInputChange(event.target.value)}
                  placeholder="dd/mm/yyyy"
                  inputMode="numeric"
                  maxLength={10}
                />
              </div>
              </div>

            <div className="auth-field">
              <label>Giới tính</label>
              <div className="auth-input-shell">
                <select
                  value={form.gender}
                  onChange={(event) => setForm((prev) => ({ ...prev, gender: event.target.value }))}
                >
                  <option value="">Chọn giới tính</option>
                  <option value="NAM">Nam</option>
                  <option value="NU">Nữ</option>
                  <option value="KHAC">Khác</option>
                </select>
              </div>
            </div>

            <div className="auth-field">
              <label>Số bảo hiểm</label>
              <div className="auth-input-shell">
                <input
                  value={form.healthInsuranceCardNumber}
                  onChange={(event) => setForm((prev) => ({ ...prev, healthInsuranceCardNumber: event.target.value }))}
                  placeholder="Nhập số thẻ BHYT"
                />
              </div>
            </div>
          </div>

          <div className="auth-field">
            <label>Địa chỉ thường trú</label>
            <div className="auth-input-shell textarea">
              <textarea
                rows={4}
                value={form.address}
                onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
                placeholder="Tự nhập địa chỉ đầy đủ"
              />
            </div>
          </div>

          <div className="section-actions auth-actions-row">
            <Link className="btn" to={loginLink}>
              Quay lại
            </Link>
            <button type="button" className="btn primary" onClick={goNext} disabled={loading}>
              {loading ? "Đang kiểm tra..." : "Tiếp theo"}
            </button>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="auth-form">
          <VietnamAdministrativeFieldset
            searchable
            provinceCode={form.currentResidenceProvinceCode}
            wardCode={form.currentResidenceWardCode}
            onProvinceChange={(value) =>
              setForm((prev) => ({
                ...prev,
                currentResidenceProvinceCode: value,
                currentResidenceWardCode: "",
              }))
            }
            onWardChange={(value) => setForm((prev) => ({ ...prev, currentResidenceWardCode: value }))}
          />

          <div className="auth-field">
            <label>Số nhà / địa chỉ chi tiết</label>
            <div className="auth-input-shell textarea">
              <textarea
                rows={4}
                value={form.currentResidenceHouseNumber}
                onChange={(event) => setForm((prev) => ({ ...prev, currentResidenceHouseNumber: event.target.value }))}
                placeholder="Ví dụ: Số 12, ngõ 30, tổ 8..."
              />
            </div>
          </div>

          {currentResidenceText ? <div className="auth-helper-text">Địa chỉ cư trú hiện tại: {currentResidenceText}</div> : null}

          <div className="section-actions auth-actions-row">
            <button type="button" className="btn" onClick={goBack}>
              Quay lại
            </button>
            <button type="button" className="btn primary" onClick={goNext}>
              Tiếp theo
            </button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="auth-form">
          <div className="auth-field">
            <label>Tên đăng nhập</label>
            <div className="auth-input-shell">
              <input
                value={form.username}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, username: event.target.value }));
                  setUsernameState({ status: "idle", message: "" });
                }}
                onBlur={handleUsernameBlur}
                placeholder="Tự đặt tên đăng nhập"
                autoComplete="username"
              />
            </div>
            {usernameState.message ? (
              <div className={`auth-helper-text${usernameState.status === "unavailable" ? " error" : ""}`}>
                {usernameState.message}
              </div>
            ) : null}
          </div>

          <div className="auth-field">
            <label>Email</label>
            <div className="auth-input-shell">
              <input
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                placeholder="Nhập email"
                autoComplete="email"
              />
            </div>
          </div>

          <div className="grid two-grid">
            <div className="auth-field">
              <label>Mật khẩu</label>
              <div className="auth-input-shell">
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                  placeholder="Nhập mật khẩu"
                  autoComplete="new-password"
                />
                <EyeButton visible={showPassword} onClick={() => setShowPassword((prev) => !prev)} />
              </div>
            </div>

            <div className="auth-field">
              <label>Xác nhận mật khẩu</label>
              <div className="auth-input-shell">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={form.confirmPassword}
                  onChange={(event) => setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                  placeholder="Nhập lại mật khẩu"
                  autoComplete="new-password"
                />
                <EyeButton visible={showConfirmPassword} onClick={() => setShowConfirmPassword((prev) => !prev)} />
              </div>
            </div>
          </div>

          <div className="section-actions auth-actions-row">
            <button type="button" className="btn" onClick={goBack}>
              Quay lại
            </button>
            <button type="button" className="btn primary" onClick={handlePrepareOtp} disabled={loading}>
              {loading ? "Đang gửi OTP..." : "Tạo tài khoản"}
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <form className="auth-form" onSubmit={handleCompleteRegistration}>
          {otpState.requestId ? (
            <>
              <div className="otp-notice-banner">
                <div className="otp-notice-label">Xác thực OTP</div>
                <div>Mã OTP 6 số đã được gửi về số: <strong>{maskPhone(form.phone)}</strong></div>
                {otpState.mockOtp ? <div className="otp-notice-code">Mã xác thực: {otpState.mockOtp}</div> : null}
              </div>

              <div className="otp-status-block">
                <div className="otp-status-title">Nhập mã OTP gồm 6 số</div>
                <div className="otp-status-text">
                  Mã còn hiệu lực trong: <strong>{Math.floor(otpSecondsLeft / 60)}:{String(otpSecondsLeft % 60).padStart(2, "0")}</strong>
                </div>
                <div className="auth-helper-text">Nhập đủ 6 số hệ thống sẽ tự động xác nhận.</div>
              </div>
            </>
          ) : (
            <div className="otp-status-block">
              <div className="otp-status-title">OTP đã hết hạn</div>
              <div className="otp-status-text">Vui lòng gửi OTP mới để tiếp tục đăng ký.</div>
            </div>
          )}

          <div className="otp-digit-grid">
            {otpState.digits.map((digit, index) => (
              <OtpDigitInput
                key={index}
                id={`otp-digit-${index}`}
                value={digit}
                onChange={(event) => handleOtpDigitChange(index, event.target.value)}
                onKeyDown={(event) => handleOtpKeyDown(index, event)}
                disabled={!otpState.requestId || otpSubmitting}
              />
            ))}
          </div>

          <div className="section-actions auth-actions-row">
            <button type="button" className="btn" onClick={goBack}>
              Quay lại
            </button>
            <button type="button" className="btn" onClick={handleResendOtp} disabled={loading}>
              {otpState.requestId ? "Gửi lại OTP" : "Gửi OTP mới"}
            </button>
            <button className="btn primary" disabled={otpSubmitting || !otpState.requestId || otpCode.length !== 6}>
              {otpSubmitting ? "Đang xác thực..." : "Tự động xác nhận khi đủ 6 số"}
            </button>
          </div>
        </form>
      ) : null}
    </AuthShell>
  );
}
