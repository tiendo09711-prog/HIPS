import React from "react";

export default function Card({ title, subtitle, children, actions, className = "" }) {
  return (
    <section className={`card${className ? ` ${className}` : ""}`}>
      {title || subtitle || actions ? (
        <div className="card-header">
          <div className="card-header-copy">
            {title ? <h3>{title}</h3> : null}
            {subtitle ? <div className="muted section-space">{subtitle}</div> : null}
          </div>
          {actions ? <div className="section-actions">{actions}</div> : null}
        </div>
      ) : null}

      <div className="card-body">{children}</div>
    </section>
  );
}
