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
import { normalizeNextPath } from "../../auth/nextPath.js";

const REGISTER_STEPS = [
  { id: 0, label: "Thong tin ca nhan" },
  { id: 1, label: "Dia chi hien tai" },
  { id: 2, label: "Tai khoan" },
  { id: 3, label: "Xac thuc OTP" },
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
      aria-label={visible ? "An mat khau" : "Hien mat khau"}
    >
      {visible ? "An" : "Hien"}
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
    setError("OTP da het han. Vui long gui OTP moi.");
  }, [isOtpExpired]);

  function validatePersonalStep() {
    if (!form.fullName.trim()) return "Vui long nhap ho va ten.";
    if (!form.identityNo.trim()) return "Vui long nhap so CCCD.";
    if (!/^\d{12}$/.test(form.identityNo.trim())) return "So CCCD phai gom 12 chu so.";
    if (!form.phone.trim()) return "Vui long nhap so dien thoai.";
    if (!/^\d{10}$/.test(form.phone.trim())) return "So dien thoai phai gom 10 chu so.";
    if (!dobInput.trim()) return "Vui long nhap ngay sinh.";
    if (!form.dob) return "Ngay sinh khong hop le.";
    if (new Date(`${form.dob}T00:00:00`).getTime() > Date.now()) return "Ngay sinh khong duoc lon hon hom nay.";
    if (!form.gender) return "Vui long chon gioi tinh.";
    if (!form.address.trim()) return "Vui long nhap dia chi thuong tru.";
    if (!form.healthInsuranceCardNumber.trim()) return "Vui long nhap so bao hiem.";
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
    if (!form.currentResidenceProvinceCode) return "Vui long chon tinh/thanh pho hien tai.";
    if (!form.currentResidenceWardCode) return "Vui long chon xa/phuong hien tai.";
    if (!form.currentResidenceHouseNumber.trim()) return "Vui long nhap so nha hoac dia chi chi tiet.";
    return "";
  }

  function validateAccountStep() {
    if (!form.username.trim()) return "Vui long nhap ten dang nhap.";
    if (!form.email.trim()) return "Vui long nhap email.";
    if (!isValidEmail(form.email)) return "Email khong dung dinh dang.";
    if (!form.password) return "Vui long nhap mat khau.";
    if (form.password.length < 6) return "Mat khau phai co it nhat 6 ky tu.";
    if (!form.confirmPassword) return "Vui long xac nhan mat khau.";
    if (form.password !== form.confirmPassword) return "Xac nhan mat khau chua khop.";
    if (usernameState.status === "unavailable") return usernameState.message || "Ten dang nhap da ton tai.";
    return "";
  }

  async function validatePersonalStepAvailability() {
    const result = await checkRegistrationAvailability({
      phone: form.phone.trim(),
      identityNo: form.identityNo.trim(),
    });

    if (!result?.available) {
      return result?.message || "So dien thoai hoac CCCD khong hop le.";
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
      return availability?.message || "Thong tin dang ky khong hop le.";
    }

    return "";
  }

  async function ensureUsernameAvailable() {
    const username = form.username.trim();
    if (!username) return false;

    setUsernameState({ status: "checking", message: "Dang kiem tra ten dang nhap..." });

    try {
      const result = await checkUsernameAvailability(username);
      setForm((prev) => ({ ...prev, username: result.normalizedUsername || prev.username.trim().toLowerCase() }));
      setUsernameState({
        status: result.available ? "available" : "unavailable",
        message: result.message || "",
      });
      return Boolean(result.available);
    } catch (err) {
      setUsernameState({
        status: "unavailable",
        message: err.message || "Khong kiem tra duoc ten dang nhap",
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
        setError(err.message || "Khong kiem tra duoc so dien thoai va CCCD");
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
      setError("Ten dang nhap chua san sang de su dung.");
      return;
    }

    try {
      const availabilityMessage = await validateAccountStepAvailability();
      if (availabilityMessage) {
        setError(availabilityMessage);
        return;
      }
    } catch (err) {
      setError(err.message || "Khong kiem tra duoc thong tin dang ky");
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
      setError(err.message || "Khong tao duoc OTP xac thuc");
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
      throw new Error("OTP chua duoc tao. Vui long gui OTP moi.");
    }

    if (otpSecondsLeft <= 0) {
      throw new Error("OTP da het han. Vui long gui OTP moi.");
    }

    if (otpCode.length !== 6) {
      throw new Error("Vui long nhap day du 6 so OTP.");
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
      identityDocument: "Can cuoc cong dan",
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
      setError(err.message || "Khong the hoan tat dang ky");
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
      title="Tao tai khoan benh nhan"
      subtitle="Dang ky theo 3 buoc thong tin va 1 buoc xac thuc so dien thoai."
      footer={<Link to={loginLink}>Da co tai khoan</Link>}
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
              <label>Ho va ten</label>
              <div className="auth-input-shell">
                <input
                  value={form.fullName}
                  onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))}
                  placeholder="Nhap ho va ten"
                />
              </div>
            </div>

            <div className="auth-field">
              <label>So CCCD</label>
              <div className="auth-input-shell">
                <input
                  value={form.identityNo}
                  onChange={(event) => setForm((prev) => ({ ...prev, identityNo: event.target.value }))}
                  placeholder="Nhap so CCCD"
                  inputMode="numeric"
                  maxLength={12}
                />
              </div>
            </div>

            <div className="auth-field">
              <label>So dien thoai</label>
              <div className="auth-input-shell">
                <input
                  value={form.phone}
                  onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                  placeholder="Nhap so dien thoai"
                  inputMode="tel"
                  maxLength={10}
                />
              </div>
            </div>

            <div className="auth-field">
              <label>Ngay sinh</label>
              <div className="auth-input-shell">
                <input
                  value={dobInput}
                  onChange={(event) => handleDobInputChange(event.target.value)}
                  placeholder="dd/mm/yyyy"
                  inputMode="numeric"
                  maxLength={10}
                />
              </div>
              <div className="auth-helper-text">Nhap lien 8 so, vi du 29012005 se thanh 29/01/2005.</div>
            </div>

            <div className="auth-field">
              <label>Gioi tinh</label>
              <div className="auth-input-shell">
                <select
                  value={form.gender}
                  onChange={(event) => setForm((prev) => ({ ...prev, gender: event.target.value }))}
                >
                  <option value="">Chon gioi tinh</option>
                  <option value="NAM">Nam</option>
                  <option value="NU">Nu</option>
                  <option value="KHAC">Khac</option>
                </select>
              </div>
            </div>

            <div className="auth-field">
              <label>So bao hiem</label>
              <div className="auth-input-shell">
                <input
                  value={form.healthInsuranceCardNumber}
                  onChange={(event) => setForm((prev) => ({ ...prev, healthInsuranceCardNumber: event.target.value }))}
                  placeholder="Nhap so the BHYT"
                />
              </div>
            </div>
          </div>

          <div className="auth-field">
            <label>Dia chi thuong tru</label>
            <div className="auth-input-shell textarea">
              <textarea
                rows={4}
                value={form.address}
                onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
                placeholder="Tu nhap dia chi day du"
              />
            </div>
          </div>

          <div className="section-actions auth-actions-row">
            <Link className="btn" to={loginLink}>
              Quay lai
            </Link>
            <button type="button" className="btn primary" onClick={goNext} disabled={loading}>
              {loading ? "Dang kiem tra..." : "Tiep theo"}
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
            <label>So nha / dia chi chi tiet</label>
            <div className="auth-input-shell textarea">
              <textarea
                rows={4}
                value={form.currentResidenceHouseNumber}
                onChange={(event) => setForm((prev) => ({ ...prev, currentResidenceHouseNumber: event.target.value }))}
                placeholder="Vi du: So 12, ngo 30, to 8..."
              />
            </div>
          </div>

          {currentResidenceText ? <div className="auth-helper-text">Dia chi cu tru hien tai: {currentResidenceText}</div> : null}

          <div className="section-actions auth-actions-row">
            <button type="button" className="btn" onClick={goBack}>
              Quay lai
            </button>
            <button type="button" className="btn primary" onClick={goNext}>
              Tiep theo
            </button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="auth-form">
          <div className="auth-field">
            <label>Ten dang nhap</label>
            <div className="auth-input-shell">
              <input
                value={form.username}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, username: event.target.value }));
                  setUsernameState({ status: "idle", message: "" });
                }}
                onBlur={handleUsernameBlur}
                placeholder="Tu dat ten dang nhap"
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
                placeholder="Nhap email"
                autoComplete="email"
              />
            </div>
          </div>

          <div className="grid two-grid">
            <div className="auth-field">
              <label>Mat khau</label>
              <div className="auth-input-shell">
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                  placeholder="Nhap mat khau"
                  autoComplete="new-password"
                />
                <EyeButton visible={showPassword} onClick={() => setShowPassword((prev) => !prev)} />
              </div>
            </div>

            <div className="auth-field">
              <label>Xac nhan mat khau</label>
              <div className="auth-input-shell">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={form.confirmPassword}
                  onChange={(event) => setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                  placeholder="Nhap lai mat khau"
                  autoComplete="new-password"
                />
                <EyeButton visible={showConfirmPassword} onClick={() => setShowConfirmPassword((prev) => !prev)} />
              </div>
            </div>
          </div>

          <div className="section-actions auth-actions-row">
            <button type="button" className="btn" onClick={goBack}>
              Quay lai
            </button>
            <button type="button" className="btn primary" onClick={handlePrepareOtp} disabled={loading}>
              {loading ? "Dang gui OTP..." : "Tao tai khoan"}
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <form className="auth-form" onSubmit={handleCompleteRegistration}>
          {otpState.requestId ? (
            <>
              <div className="otp-demo-banner">
                <div className="otp-demo-label">Demo OTP</div>
                <div>Ma OTP 6 so da duoc gui ve so: <strong>{maskPhone(form.phone)}</strong></div>
                {otpState.mockOtp ? <div className="otp-demo-code">Ma demo: {otpState.mockOtp}</div> : null}
              </div>

              <div className="otp-status-block">
                <div className="otp-status-title">Nhap ma OTP gom 6 so</div>
                <div className="otp-status-text">
                  Ma con hieu luc trong: <strong>{Math.floor(otpSecondsLeft / 60)}:{String(otpSecondsLeft % 60).padStart(2, "0")}</strong>
                </div>
                <div className="auth-helper-text">Nhap du 6 so he thong se tu dong xac nhan.</div>
              </div>
            </>
          ) : (
            <div className="otp-status-block">
              <div className="otp-status-title">OTP da het han</div>
              <div className="otp-status-text">Vui long gui OTP moi de tiep tuc dang ky.</div>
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
              Quay lai
            </button>
            <button type="button" className="btn" onClick={handleResendOtp} disabled={loading}>
              {otpState.requestId ? "Gui lai OTP" : "Gui OTP moi"}
            </button>
            <button className="btn primary" disabled={otpSubmitting || !otpState.requestId || otpCode.length !== 6}>
              {otpSubmitting ? "Dang xac thuc..." : "Tu dong xac nhan khi du 6 so"}
            </button>
          </div>
        </form>
      ) : null}
    </AuthShell>
  );
}
