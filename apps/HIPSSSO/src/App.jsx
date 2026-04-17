import React, { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { getTenantSettings, login, logout as logoutInternal, me } from "./api/internalAuthApi.js";
import { attachAccessToken, resolveInternalDestination } from "./auth/navigation.js";
import { translateInternalAuthMessage } from "./auth/messages.js";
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

function BrandSymbol() {
  return (
    <div className="sso-brand-symbol" aria-hidden="true">
      <div className="sso-brand-symbol-ring" />
      <div className="sso-brand-symbol-cross" />
    </div>
  );
}

function LoginScreen() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tenantName, setTenantName] = useState("HIPS Hospital");

  const returnTo = searchParams.get("returnTo") || "";
  const loggedOut = searchParams.get("loggedOut") === "1";
  const destinationLabel = useMemo(() => {
    if (!returnTo) return "Hệ thống nội bộ";
    try {
      const url = new URL(returnTo);
      return url.host;
    } catch {
      return "Hệ thống nội bộ";
    }
  }, [returnTo]);
  useEffect(() => {
    let active = true;

    async function loadTenantBrand() {
      try {
        const result = await getTenantSettings();
        const name = String(result?.item?.name || "").trim();
        if (active && name) {
          setTenantName(name);
        }
      } catch {
        // Keep fallback brand when settings are unavailable.
      }
    }

    loadTenantBrand();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (loggedOut) {
        clearStoredAccessToken();
        try {
          await logoutInternal();
        } catch {
          // Ignore logout cleanup errors and continue showing the login form.
        }

        if (active) {
          setNotice("Bạn đã đăng xuất khỏi hệ thống nội bộ.");
          setCheckingSession(false);
        }
        return;
      }

      try {
        const session = await me();
        if (!active || !session?.user) return;
        if (session.accessToken) {
          storeAccessToken(session.accessToken);
        }
        const destination = resolveInternalDestination(returnTo, session.targetPortal);
        const token = session.accessToken || getStoredAccessToken();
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
  }, [loggedOut, returnTo]);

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
      setError(translateInternalAuthMessage(err.message, "Đăng nhập thất bại."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="sso-page">
      <div className="sso-backdrop" />
      <main className="sso-main">
        <section className="sso-card-shell">
          <div className="sso-brand-block">
            <BrandSymbol />
            <div className="sso-brand-title">{tenantName.toUpperCase()}</div>
            <div className="sso-brand-subtitle">HIPSSSO</div>
          </div>

          <div className="sso-copy-block">
            <h1>Đăng nhập nội bộ</h1>
            <p>{`Cổng xác thực tập trung của ${tenantName} cho Staff, Admin và Gov. Tài khoản bệnh nhân không đăng nhập tại đây.`}</p>
          </div>

          <div className="sso-panel">
            {notice ? <div className="sso-feedback">{notice}</div> : null}
            {error ? <div className="sso-feedback error">{error}</div> : null}
            {checkingSession ? <div className="sso-feedback">Đang kiểm tra phiên đăng nhập nội bộ...</div> : null}

            <form className="sso-form" onSubmit={handleSubmit}>
              <div className="sso-field">
                <label>Tài khoản nội bộ</label>
                <div className="sso-input-shell">
                  <UserIcon />
                  <input
                    value={form.identifier}
                    onChange={(event) => setForm((prev) => ({ ...prev, identifier: event.target.value }))}
                    placeholder="Nhập username, email hoặc mã nội bộ"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="sso-field">
                <label>Mật khẩu</label>
                <div className="sso-input-shell">
                  <LockIcon />
                  <input
                    type="password"
                    value={form.password}
                    onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <button className="sso-submit-btn" disabled={loading || checkingSession}>
                <span>{loading ? "Đang đăng nhập..." : "Đăng nhập"}</span>
                <ArrowIcon />
              </button>
            </form>
          </div>
        </section>
      </main>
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
