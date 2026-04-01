import React, { useState } from "react";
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

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await login(form.emailOrUsername, form.password);
      const returnTo = searchParams.get("returnTo");
      if (returnTo) {
        window.location.href = returnTo;
        return;
      }

      window.location.href = result.targetPortal || "http://localhost:5173";
    } catch (err) {
      setError(err.message || "Dang nhap that bai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 480, margin: "32px auto" }}>
      <h1>Dang nhap HIPS</h1>

      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label>Email hoac username</label>
          <input
            value={form.emailOrUsername}
            onChange={(e) => setForm((prev) => ({ ...prev, emailOrUsername: e.target.value }))}
            placeholder="Benh nhan / nhan vien / quan tri"
          />
        </div>

        <div>
          <label>Mat khau</label>
          <div className="password-field">
            <input
              className="password-field-input"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Nhap mat khau"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "An mat khau" : "Hien mat khau"}
              title={showPassword ? "An mat khau" : "Hien mat khau"}
            >
              {showPassword ? "An" : "Hien"}
            </button>
          </div>
        </div>

        {error ? <div className="error-box">{error}</div> : null}

        <button className="btn primary" disabled={loading}>
          {loading ? "Dang dang nhap..." : "Dang nhap"}
        </button>

        <div className="muted">
          Chua co tai khoan? <Link to="/register">Dang ky patient portal</Link>
        </div>
      </form>
    </section>
  );
}
