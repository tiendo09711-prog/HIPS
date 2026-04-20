import React from "react";
import Reveal from "./Reveal.jsx";

export default function PageHero({ kicker, title, description, actions, stats = [], aside }) {
  const hasAside = Boolean(aside);

  return (
    <Reveal className="staff-page-hero-shell" delay={40}>
      <section className={`staff-page-hero${hasAside ? "" : " single-column"}`}>
        <div className="staff-page-hero-copy">
          {kicker ? <div className="section-kicker light">{kicker}</div> : null}
          {title ? <h1 className="staff-page-title">{title}</h1> : null}
          {description ? <p className="staff-page-description">{description}</p> : null}
          {actions?.length ? <div className="staff-page-actions">{actions}</div> : null}
          {stats?.length ? (
            <div className="staff-page-stats">
              {stats.map((item, index) => (
                <div
                  className={`staff-hero-stat${item.featured ? " featured" : ""}`}
                  key={`${item.label || "stat"}-${index}`}
                >
                  <div className="staff-hero-stat-label">{item.label}</div>
                  <div className="staff-hero-stat-value">{item.value}</div>
                  {item.note ? <div className="staff-hero-stat-note">{item.note}</div> : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {hasAside ? (
          <div className="staff-page-hero-aside">
            <div className="staff-page-hero-orb staff-page-hero-orb-one" aria-hidden="true" />
            <div className="staff-page-hero-orb staff-page-hero-orb-two" aria-hidden="true" />
            <div className="staff-page-hero-panel">{aside}</div>
          </div>
        ) : null}
      </section>
    </Reveal>
  );
}
