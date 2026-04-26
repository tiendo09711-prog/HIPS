import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import { login } from "../api/authApi.js";
import { attachAccessToken } from "../auth/navigation.js";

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

export default function Login() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const returnTo = searchParams.get("returnTo") || "";
  const registeredUsername = searchParams.get("username") || "";
  const registered = searchParams.get("registered") === "1";
  const resetDone = searchParams.get("reset") === "1";

  const registerLink = useMemo(() => {
    const next = new URLSearchParams();
    if (returnTo) next.set("returnTo", returnTo);
    return `/register${next.toString() ? `?${next.toString()}` : ""}`;
  }, [returnTo]);

  const forgotPasswordLink = useMemo(() => {
    const next = new URLSearchParams();
    if (returnTo) next.set("returnTo", returnTo);
    return `/forgot-password${next.toString() ? `?${next.toString()}` : ""}`;
  }, [returnTo]);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await login(form.identifier, form.password);
      if (returnTo) {
        window.location.href = attachAccessToken(returnTo, result.accessToken);
        return;
      }

      window.location.href = attachAccessToken(result.targetPortal || "http://localhost:5174", result.accessToken);
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Xin chào, vui lòng đăng nhập để sử dụng hệ thống"
      subtitle="Đăng nhập bằng tên đăng nhập hoặc số CCCD. VNeID sẽ được bổ sung ở bước sau."
      footer={
        <>
          <Link to={forgotPasswordLink}>Quên mật khẩu?</Link>
          <Link to={registerLink}>Tạo tài khoản mới</Link>
        </>
      }
    >
      {registered ? (
        <div className="success-box auth-notice">
          Tài khoản đã được tạo thành công.
          {registeredUsername ? ` Bạn có thể đăng nhập bằng username "${registeredUsername}" hoặc bằng CCCD.` : ""}
        </div>
      ) : null}
      {resetDone ? <div className="success-box auth-notice">Mật khẩu đã được cập nhật. Bạn có thể đăng nhập lại ngay.</div> : null}
      {error ? <div className="error-box auth-notice">{error}</div> : null}

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label>Tài khoản/CCCD</label>
          <div className="auth-input-shell">
            <input
              value={form.identifier}
              onChange={(event) => setForm((prev) => ({ ...prev, identifier: event.target.value }))}
              placeholder="Nhập tên đăng nhập hoặc CCCD"
              autoComplete="username"
            />
          </div>
        </div>

        <div className="auth-field">
          <label>Mật khẩu</label>
          <div className="auth-input-shell">
            <input
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
            />
            <EyeButton visible={showPassword} onClick={() => setShowPassword((prev) => !prev)} />
          </div>
        </div>

        <button className="btn primary auth-submit-btn" disabled={loading}>
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>

        <button type="button" className="btn auth-secondary-btn" disabled title="Tạm thời chưa hỗ trợ">
          Đăng nhập bằng VNeID
        </button>
      </form>
    </AuthShell>
  );
}
