import React from "react";
import { Link } from "react-router-dom";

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
            <Link className="auth-back-link" to="/">
              ← Trang chủ
            </Link>
          </div>
        ) : null}

        <div className="auth-brand-block">
          <BrandSymbol />
          <div className="auth-brand-title">BỆNH VIỆN BẠCH MAI</div>
          <div className="auth-brand-subtitle">BACH MAI HOSPITAL</div>
        </div>

        <div className="auth-copy-block">
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>

        <div className="auth-panel">
          {children}
        </div>

        {footer ? <div className="auth-footer-links">{footer}</div> : null}
      </div>
    </section>
  );
}
