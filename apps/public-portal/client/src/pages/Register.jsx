import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { register } from "../api/authApi.js";

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function isStrongPassword(value) {
  return /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(String(value || ""));
}

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "";
  const loginHref = useMemo(
    () => `/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`,
    [returnTo]
  );
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const normalizedPhone = normalizePhone(form.phone);
    if (!normalizedPhone) {
      setLoading(false);
      setError("Vui lòng nhập số điện thoại");
      return;
    }

    if (!isStrongPassword(form.password)) {
      setLoading(false);
      setError("Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ và số");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setLoading(false);
      setError("Mật khẩu xác nhận chưa khớp");
      return;
    }

    try {
      await register({
        fullName: form.fullName.trim(),
        phone: normalizedPhone,
        password: form.password,
      });

      const next = new URLSearchParams();
      next.set("registered", "1");
      next.set("phone", normalizedPhone);
      if (returnTo) {
        next.set("returnTo", returnTo);
      }
      navigate(`/login?${next.toString()}`, { replace: true });
    } catch (err) {
      setError(err.message || "Đăng ký thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 520, margin: "32px auto" }}>
      <h1>Đăng ký tài khoản bệnh nhân</h1>
      <p className="muted">
        Tài khoản sẽ dùng số điện thoại làm username để đăng nhập vào Patient Portal.
      </p>

      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label>Họ và tên</label>
          <input
            value={form.fullName}
            onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))}
            placeholder="Nguyễn Văn A"
          />
        </div>

        <div>
          <label>Số điện thoại</label>
          <input
            value={form.phone}
            onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
            placeholder="0901234567"
            inputMode="numeric"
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
              placeholder="Ít nhất 8 ký tự, gồm chữ và số"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? "Ẩn" : "Hiện"}
            </button>
          </div>
        </div>

        <div>
          <label>Xác nhận mật khẩu</label>
          <input
            type={showPassword ? "text" : "password"}
            value={form.confirmPassword}
            onChange={(event) => setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
            placeholder="Nhập lại mật khẩu"
          />
        </div>

        {error ? <div className="error-box">{error}</div> : null}

        <button className="btn primary" disabled={loading}>
          {loading ? "Đang tạo tài khoản..." : "Đăng ký"}
        </button>
      </form>

      <div className="muted" style={{ marginTop: 16 }}>
        Đã có tài khoản?{" "}
        <Link to={loginHref} style={{ color: "#0d9151", fontWeight: 700 }}>
          Đăng nhập
        </Link>
      </div>
    </section>
  );
}
