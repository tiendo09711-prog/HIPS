import React, { useEffect, useState } from "react";
import { PORTAL_URLS } from "../auth/navigation.js";
import { getTenantSettings } from "../api/authApi.js";

function BrandSymbol() {
  return (
    <div className="auth-brand-symbol" aria-hidden="true">
      <div className="auth-brand-symbol-ring" />
      <div className="auth-brand-symbol-cross" />
    </div>
  );
}

export default function AuthShell({
  title,
  subtitle,
  children,
  footer = null,
  showBackHome = true,
}) {
  const [tenantName, setTenantName] = useState("Bệnh viện Đa khoa PTIT");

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
        // Keep the fallback brand when settings are unavailable.
      }
    }

    loadTenantBrand();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="auth-page">
      <div className="auth-backdrop" />
      <div className="auth-card-shell">
        {showBackHome ? (
          <div className="auth-topbar">
            <a className="auth-back-link" href={PORTAL_URLS.PUBLIC}>
              Trang chủ
            </a>
          </div>
        ) : null}

        <div className="auth-brand-block">
          <BrandSymbol />
          <div className="auth-brand-title">{tenantName.toUpperCase()}</div>
          <div className="auth-brand-subtitle">CỔNG BỆNH NHÂN</div>
        </div>

        <div className="auth-copy-block">
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>

        <div className="auth-panel">{children}</div>

        {footer ? <div className="auth-footer-links">{footer}</div> : null}
      </div>
    </section>
  );
}
