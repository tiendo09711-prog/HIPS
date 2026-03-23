import React from "react";

export default function Card({ title, subtitle, actions, children }) {
  return (
    <section className="card">
      {title ? <h3>{title}</h3> : null}
      {subtitle ? <div className="muted section-space">{subtitle}</div> : null}
      {children}
      {actions ? <div className="section-actions">{actions}</div> : null}
    </section>
  );
}
