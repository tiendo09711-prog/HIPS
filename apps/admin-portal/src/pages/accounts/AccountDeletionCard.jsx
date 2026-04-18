import React from "react";
import Card from "../../components/Card.jsx";

export default function AccountDeletionCard({
  title,
  subtitle,
  warning,
  adminPassword,
  submitting = false,
  error = "",
  onPasswordChange,
  onCancel,
  onSubmit,
  confirmLabel = "Xoa tai khoan",
}) {
  return (
    <Card title={title} subtitle={subtitle}>
      <form className="form" onSubmit={onSubmit}>
        <div className="error-box">
          <strong>Canh bao:</strong> {warning}
        </div>

        <div>
          <label>Mat khau tai khoan admin</label>
          <input
            type="password"
            value={adminPassword}
            onChange={(event) => onPasswordChange(event.target.value)}
            autoComplete="current-password"
          />
        </div>

        {error ? <div className="error-box">{error}</div> : null}

        <div className="section-actions">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Dang xoa..." : confirmLabel}
          </button>
          <button className="btn" type="button" onClick={onCancel} disabled={submitting}>
            Dong
          </button>
        </div>
      </form>
    </Card>
  );
}
