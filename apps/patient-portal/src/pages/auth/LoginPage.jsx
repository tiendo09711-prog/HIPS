import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../../components/AuthShell.jsx";
import { login } from "../../api/authApi.js";
import { normalizeNextPath } from "../../auth/nextPath.js";
import { storeAccessToken } from "../../auth/tokenStorage.js";

function EyeButton({ visible, onClick }) {
  return (
    <button
      type="button"
      className="auth-input-action"
      onClick={onClick}
      aria-label={visible ? "An mat khau" : "Hien mat khau"}
    >
      {visible ? "An" : "Hien"}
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
      setError(err.message || "Dang nhap that bai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Dang nhap benh nhan"
      subtitle="Nguoi benh di tu public portal vao day de tiep tuc dat lich, xem lich su kham va quan ly ho so."
      footer={
        <>
          <Link to={forgotPasswordLink}>Quen mat khau?</Link>
          <Link to={registerLink}>Tao tai khoan moi</Link>
        </>
      }
    >
      {registered ? (
        <div className="success-box auth-notice">
          Tai khoan da duoc tao thanh cong.
          {registeredUsername ? ` Ban co the dang nhap bang username "${registeredUsername}" hoac CCCD.` : ""}
        </div>
      ) : null}
      {resetDone ? <div className="success-box auth-notice">Mat khau da duoc cap nhat. Ban co the dang nhap lai ngay.</div> : null}
      {error ? <div className="error-box auth-notice">{error}</div> : null}

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label>Tai khoan/CCCD</label>
          <div className="auth-input-shell">
            <input
              value={form.identifier}
              onChange={(event) => setForm((prev) => ({ ...prev, identifier: event.target.value }))}
              placeholder="Nhap ten dang nhap hoac CCCD"
              autoComplete="username"
            />
          </div>
        </div>

        <div className="auth-field">
          <label>Mat khau</label>
          <div className="auth-input-shell">
            <input
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder="Nhap mat khau"
              autoComplete="current-password"
            />
            <EyeButton visible={showPassword} onClick={() => setShowPassword((prev) => !prev)} />
          </div>
        </div>

        <button className="btn primary auth-submit-btn" disabled={loading}>
          {loading ? "Dang dang nhap..." : "Dang nhap"}
        </button>
      </form>
    </AuthShell>
  );
}
