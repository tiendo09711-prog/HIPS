import React from "react";
import { PORTAL_URLS } from "../auth/navigation.js";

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
  return (
    <section className="auth-page">
      <div className="auth-backdrop" />
      <div className="auth-card-shell">
        {showBackHome ? (
          <div className="auth-topbar">
            <a className="auth-back-link" href={PORTAL_URLS.PUBLIC}>
              Trang chu
            </a>
          </div>
        ) : null}

        <div className="auth-brand-block">
          <BrandSymbol />
          <div className="auth-brand-title">BENH VIEN BACH MAI</div>
          <div className="auth-brand-subtitle">PATIENT PORTAL</div>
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
