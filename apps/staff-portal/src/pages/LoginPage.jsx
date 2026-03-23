import React, { useState } from "react";
import Card from "../components/Card.jsx";

export default function LoginPage({ onLogin }) {
  const [form, setForm] = useState({ emailOrUsername: "doctor01", password: "123456" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await onLogin(form.emailOrUsername, form.password);
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="center-shell">
      <Card
        title="Đăng nhập Staff Portal"
        subtitle="Tài khoản phải có role STAFF. Với seed khớp staffProfile, bạn có thể dùng doctor01 / 123456"
      >
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Email hoặc username</label>
            <input
              value={form.emailOrUsername}
              onChange={(e) => setForm((prev) => ({ ...prev, emailOrUsername: e.target.value }))}
              placeholder="doctor01 hoặc doctor@hips.local"
            />
          </div>
          <div>
            <label>Mật khẩu</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Nhập mật khẩu"
            />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={loading}>
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>
      </Card>
    </div>
  );
}
