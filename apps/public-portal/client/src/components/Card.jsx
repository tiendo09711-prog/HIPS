import React from "react";

export default function Card({ title, subtitle, children, actions }) {
  return (
    <div className="card">
      {title ? <h3>{title}</h3> : null}
      {subtitle ? <div className="muted" style={{marginBottom: 10}}>{subtitle}</div> : null}
      {children}
      {actions ? <div style={{marginTop: 12, display:"flex", gap:10, flexWrap:"wrap"}}>{actions}</div> : null}
    </div>
  );
}
