import React, { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { login, me } from "./api/internalAuthApi.js";
import { attachAccessToken, resolveInternalDestination } from "./auth/navigation.js";
import { clearStoredAccessToken, getStoredAccessToken, storeAccessToken } from "./auth/tokenStorage.js";

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" fill="currentColor" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Z" fill="currentColor" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 5.5 12.59 6.91 16.17 10.5H5v2h11.17l-3.58 3.59L14 17.5l6-6-6-6Z" fill="currentColor" />
    </svg>
  );
}

function LoginScreen() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");

  const returnTo = searchParams.get("returnTo") || "";
  const destinationLabel = useMemo(() => {
    if (!returnTo) return "He thong noi bo";
    try {
      const url = new URL(returnTo);
      return url.host;
    } catch {
      return "He thong noi bo";
    }
  }, [returnTo]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const session = await me();
        if (!active || !session?.user) return;
        const destination = resolveInternalDestination(returnTo, session.targetPortal);
        const token = getStoredAccessToken();
        window.location.href = token ? attachAccessToken(destination, token) : destination;
      } catch {
        clearStoredAccessToken();
        if (active) setCheckingSession(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [returnTo]);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await login(form.identifier, form.password);
      storeAccessToken(result.accessToken);
      const destination = resolveInternalDestination(returnTo, result.targetPortal);
      window.location.href = attachAccessToken(destination, result.accessToken);
    } catch (err) {
      setError(err.message || "Dang nhap that bai");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sso-shell">
      <div className="sso-backdrop" />
      <div className="sso-layout">
        <section className="sso-brand-panel">
          <div className="sso-brand-mark">
            <div className="sso-brand-ring" />
            <div className="sso-brand-cross" />
          </div>
          <div className="sso-brand-copy">
            <div className="sso-brand-kicker">BO Y TE</div>
            <h1>BENH VIEN BACH MAI</h1>
            <p>Cong dang nhap mot lan cho cac portal noi bo STAFF, ADMIN va GOV.</p>
          </div>

          <div className="sso-brand-meta">
            <div className="sso-meta-item">
              <span className="sso-meta-label">Diem vao</span>
              <strong>{destinationLabel}</strong>
            </div>
            <div className="sso-meta-item">
              <span className="sso-meta-label">Hotline noi bo</span>
              <strong>8424 3869 3731</strong>
            </div>
            <div className="sso-meta-item">
              <span className="sso-meta-label">Dia chi</span>
              <strong>78 Duong Giai Phong, Ha Noi</strong>
            </div>
          </div>
        </section>

        <section className="sso-form-panel">
          <div className="sso-form-header">
            <div className="sso-form-kicker">HIPSSSO</div>
            <h2>He thong dang nhap mot lan</h2>
            <p>Chi danh cho can bo van hanh noi bo. Tai khoan benh nhan khong dang nhap tai cong nay.</p>
          </div>

          {error ? <div className="sso-feedback error">{error}</div> : null}
          {checkingSession ? <div className="sso-feedback">Dang kiem tra phien dang nhap noi bo...</div> : null}

          <form className="sso-form" onSubmit={handleSubmit}>
            <label className="sso-field">
              <span>Tai khoan</span>
              <div className="sso-input-shell">
                <UserIcon />
                <input
                  value={form.identifier}
                  onChange={(event) => setForm((prev) => ({ ...prev, identifier: event.target.value }))}
                  placeholder="Nhap tai khoan noi bo"
                  autoComplete="username"
                />
              </div>
            </label>

            <label className="sso-field">
              <span>Mat khau</span>
              <div className="sso-input-shell">
                <LockIcon />
                <input
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                  placeholder="Nhap mat khau"
                  autoComplete="current-password"
                />
              </div>
            </label>

            <button className="sso-submit-btn" disabled={loading || checkingSession}>
              <span>{loading ? "Dang dang nhap..." : "Dang nhap"}</span>
              <ArrowIcon />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginScreen />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
