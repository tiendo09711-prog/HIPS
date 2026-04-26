import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthShell from "../../components/AuthShell.jsx";
import { resetPassword } from "../../api/authApi.js";
import { translateAuthMessage } from "../../auth/messages.js";
import { normalizeNextPath } from "../../auth/nextPath.js";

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

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    phone: "",
    identityNo: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const nextPath = normalizeNextPath(searchParams.get("next"), "/");
  const loginLink = useMemo(() => {
    const next = new URLSearchParams();
    next.set("reset", "1");
    if (nextPath && nextPath !== "/") next.set("next", nextPath);
    return `/auth/login?${next.toString()}`;
  }, [nextPath]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.phone.trim() || !form.identityNo.trim() || !form.password || !form.confirmPassword) {
      setError("Vui lòng nhập đầy đủ thông tin.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Xác nhận mật khẩu chưa khớp.");
      return;
    }

    setLoading(true);
    try {
      await resetPassword({
        phone: form.phone.trim(),
        identityNo: form.identityNo.trim(),
        password: form.password,
      });

      navigate(loginLink, { replace: true });
    } catch (err) {
      setError(translateAuthMessage(err.message, "Không thể cập nhật mật khẩu."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Khôi phục mật khẩu bệnh nhân"
      subtitle="Hệ thống xác minh bằng số điện thoại và CCCD đã dùng khi đăng ký."
      footer={<Link to={`/auth/login${nextPath && nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}>Quay lại đăng nhập</Link>}
    >
      {error ? <div className="error-box auth-notice">{error}</div> : null}

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label>Số điện thoại</label>
          <div className="auth-input-shell">
            <input
              value={form.phone}
              onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
              placeholder="Nhập số điện thoại đã đăng ký"
              inputMode="tel"
              maxLength={10}
            />
          </div>
        </div>

        <div className="auth-field">
          <label>CCCD/CMND</label>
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
          <label>Mật khẩu mới</label>
          <div className="auth-input-shell">
            <input
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder="Nhập mật khẩu mới"
              autoComplete="new-password"
            />
            <EyeButton visible={showPassword} onClick={() => setShowPassword((prev) => !prev)} />
          </div>
        </div>

        <div className="auth-field">
          <label>Xác nhận mật khẩu mới</label>
          <div className="auth-input-shell">
            <input
              type={showConfirmPassword ? "text" : "password"}
              value={form.confirmPassword}
              onChange={(event) => setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
              placeholder="Nhập lại mật khẩu mới"
              autoComplete="new-password"
            />
            <EyeButton visible={showConfirmPassword} onClick={() => setShowConfirmPassword((prev) => !prev)} />
          </div>
        </div>

        <button className="btn primary auth-submit-btn" disabled={loading}>
          {loading ? "Đang gửi yêu cầu..." : "Gửi yêu cầu"}
        </button>
      </form>
    </AuthShell>
  );
}
