import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { login } from "../api/authApi.js";

export default function Login() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    emailOrUsername: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const registeredPhone = searchParams.get("phone") || "";
  const returnTo = searchParams.get("returnTo") || "";

  useEffect(() => {
    if (registeredPhone) {
      setForm((prev) => ({
        ...prev,
        emailOrUsername: registeredPhone,
      }));
    }
  }, [registeredPhone]);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await login(form.emailOrUsername, form.password);

      if (returnTo) {
        window.location.href = returnTo;
        return;
      }

      window.location.href = result.targetPortal || "http://localhost:5173";
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 480, margin: "32px auto" }}>
      <h1>Đăng nhập HIPS</h1>

      {searchParams.get("registered") === "1" ? (
        <div className="success-box" style={{ marginBottom: 16 }}>
          Đăng ký thành công. Vui lòng đăng nhập bằng số điện thoại để tiếp tục.
        </div>
      ) : null}

      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label>Số điện thoại / username / email</label>
          <input
            value={form.emailOrUsername}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, emailOrUsername: event.target.value }))
            }
            placeholder="Nhập số điện thoại đăng ký"
          />
        </div>

        <div>
          <label>Mật khẩu</label>
          <div className="password-field">
            <input
              className="password-field-input"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, password: event.target.value }))
              }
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
      </form>

      <div className="muted" style={{ marginTop: 16 }}>
        Chưa có tài khoản?{" "}
        <Link
          to={`/register${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`}
          style={{ color: "#0d9151", fontWeight: 700 }}
        >
          Đăng ký ngay
        </Link>
      </div>
    </section>
  );
}
