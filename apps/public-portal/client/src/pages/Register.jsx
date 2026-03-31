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
      setError("Vui long nhap day du thong tin bat buoc.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Xac nhan mat khau chua khop.");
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
      setError(err.message || "Dang ky that bai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ maxWidth: 560, margin: "32px auto" }}>
      <h1>Dang ky tai khoan benh nhan</h1>
      <p className="muted">
        Sau khi tao tai khoan, he thong se chuyen thang sang Patient Portal de quan ly ho so va lich hen.
      </p>

      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Ho ten</label>
            <input value={form.fullName} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} />
          </div>
          <div>
            <label>So dien thoai</label>
            <input value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div>
            <label>Email</label>
            <input value={form.email} onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))} />
          </div>
          <div>
            <label>Username (tuy chon)</label>
            <input value={form.username} onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))} />
          </div>
          <div>
            <label>Mat khau</label>
            <input type="password" value={form.password} onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))} />
          </div>
          <div>
            <label>Xac nhan mat khau</label>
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
            {loading ? "Dang tao tai khoan..." : "Tao tai khoan"}
          </button>
          <Link className="btn" to="/login">
            Da co tai khoan
          </Link>
        </div>
      </form>
    </section>
  );
}
