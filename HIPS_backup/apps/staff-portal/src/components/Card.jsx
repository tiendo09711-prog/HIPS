import React from "react";

export default function Card({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`card${className ? ` ${className}` : ""}`}>
      {title || subtitle || actions ? (
        <div className="card-head">
          <div className="card-copy">
            {title ? <h3>{title}</h3> : null}
            {subtitle ? <div className="muted section-space">{subtitle}</div> : null}
          </div>
          {actions ? <div className="section-actions card-actions">{actions}</div> : null}
        </div>
      ) : null}

      <div className="card-body">{children}</div>
    </section>
  );
}
