import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { login } from "../api/authApi.js";

export default function Login() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    emailOrUsername: "",
    password: "",
  });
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
      setError(err.message || "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 480, margin: "32px auto" }}>
      <h1>Đăng nhập HIPS SSO</h1>
      <p className="muted">Đăng nhập 1 lần, hệ thống tự chuyển đúng portal theo role.</p>

      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label>Email hoặc username</label>
          <input
            value={form.emailOrUsername}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, emailOrUsername: e.target.value }))
            }
            placeholder="patient01 / staff01 / admin"
          />
        </div>

        <div>
          <label>Mật khẩu</label>
          <input
            type="password"
            value={form.password}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, password: e.target.value }))
            }
            placeholder="Nhập mật khẩu"
          />
        </div>

        {error ? <div className="error-box">{error}</div> : null}

        <button className="btn primary" disabled={loading}>
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>
    </section>
  );
}