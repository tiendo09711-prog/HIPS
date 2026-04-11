import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { login } from "../api/authApi.js";
import { attachAccessToken } from "../auth/navigation.js";

export default function Login() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    emailOrUsername: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await login(form.emailOrUsername, form.password);
      const returnTo = searchParams.get("returnTo");
      if (returnTo) {
        window.location.href = attachAccessToken(returnTo, result.accessToken);
        return;
      }

      window.location.href = attachAccessToken(result.targetPortal || "http://localhost:5173", result.accessToken);
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 480, margin: "32px auto" }}>
      <h1>Đăng nhập HIPS</h1>

      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label>Số điện thoại, email hoặc username</label>
          <input
            value={form.emailOrUsername}
            onChange={(event) => setForm((prev) => ({ ...prev, emailOrUsername: event.target.value }))}
            placeholder="Nhập SĐT đã đăng ký hoặc email"
          />
        </div>

        <div>
          <label>Mật khẩu</label>
          <div className="password-field">
            <input
              className="password-field-input"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? "Ẩn" : "Hiện"}
            </button>
          </div>
        </div>

        {error ? <div className="error-box">{error}</div> : null}

        <button className="btn primary" disabled={loading}>
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>

        <div className="muted">
          Chưa có tài khoản? <Link to="/register">Đăng ký patient portal</Link>
        </div>
      </form>
    </section>
  );
}
