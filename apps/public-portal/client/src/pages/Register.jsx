import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { register } from "../api/authApi.js";

export default function Register() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.fullName.trim() || !form.phone.trim() || !form.email.trim() || !form.password) {
      setError("Vui lòng nhập đầy đủ thông tin bắt buộc.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Xác nhận mật khẩu chưa khớp.");
      return;
    }

    setLoading(true);
    try {
      const result = await register({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        username: form.username.trim(),
        password: form.password,
      });

      const returnTo = searchParams.get("returnTo");
      if (returnTo) {
        window.location.href = returnTo;
        return;
      }

      window.location.href = result.targetPortal || "http://localhost:5174";
    } catch (err) {
      setError(err.message || "Đăng ký thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 560, margin: "32px auto" }}>
      <h1>Đăng ký tài khoản bệnh nhân</h1>
      <p className="muted">
        Sau khi tạo tài khoản, hệ thống sẽ chuyển thẳng sang Patient Portal để quản lý hồ sơ và lịch hẹn.
      </p>

      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Họ tên</label>
            <input value={form.fullName} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} />
          </div>
          <div>
            <label>Số điện thoại</label>
            <input value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div>
            <label>Email</label>
            <input value={form.email} onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))} />
          </div>
          <div>
            <label>Username (tùy chọn)</label>
            <input value={form.username} onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))} />
          </div>
          <div>
            <label>Mật khẩu</label>
            <input type="password" value={form.password} onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))} />
          </div>
          <div>
            <label>Xác nhận mật khẩu</label>
            <input
              type="password"
              value={form.confirmPassword}
              onChange={(e) => setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
            />
          </div>
        </div>

        {error ? <div className="error-box">{error}</div> : null}

        <div className="section-actions">
          <button className="btn primary" disabled={loading}>
            {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
          </button>
          <Link className="btn" to="/login">
            Đã có tài khoản
          </Link>
        </div>
      </form>
    </section>
  );
}
