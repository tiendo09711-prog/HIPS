import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../../components/AuthShell.jsx";
import { login } from "../../api/authApi.js";
import { translateAuthMessage } from "../../auth/messages.js";
import { normalizeNextPath } from "../../auth/nextPath.js";
import { storeAccessToken } from "../../auth/tokenStorage.js";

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

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const nextPath = normalizeNextPath(searchParams.get("next"), "/");
  const registeredUsername = searchParams.get("username") || "";
  const registered = searchParams.get("registered") === "1";
  const resetDone = searchParams.get("reset") === "1";

  const registerLink = useMemo(() => {
    const next = new URLSearchParams();
    if (nextPath && nextPath !== "/") next.set("next", nextPath);
    return `/auth/register${next.toString() ? `?${next.toString()}` : ""}`;
  }, [nextPath]);

  const forgotPasswordLink = useMemo(() => {
    const next = new URLSearchParams();
    if (nextPath && nextPath !== "/") next.set("next", nextPath);
    return `/auth/forgot-password${next.toString() ? `?${next.toString()}` : ""}`;
  }, [nextPath]);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await login(form.identifier, form.password);
      storeAccessToken(result.accessToken);
      window.location.href = normalizeNextPath(nextPath, "/");
    } catch (err) {
      setError(translateAuthMessage(err.message, "Đăng nhập thất bại."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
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
          {registeredUsername ? ` Bạn có thể đăng nhập bằng username "${registeredUsername}" hoặc CCCD.` : ""}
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
      </form>
    </AuthShell>
  );
}
