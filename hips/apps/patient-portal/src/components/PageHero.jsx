import React from "react";
import Reveal from "./Reveal.jsx";

export default function PageHero({ kicker, title, description, actions, stats = [], aside }) {
  return (
    <Reveal className="patient-page-hero-shell" delay={40}>
      <section className={`patient-page-hero${aside ? "" : " single-column"}`}>
        <div className="patient-page-hero-copy">
          {kicker ? <div className="patient-section-kicker">{kicker}</div> : null}
          {title ? <h1 className="patient-page-title">{title}</h1> : null}
          {description ? <p className="patient-page-description">{description}</p> : null}
          {actions?.length ? <div className="patient-page-actions">{actions}</div> : null}
          {stats?.length ? (
            <div className="patient-page-stats">
              {stats.map((item, index) => (
                <div className="patient-hero-stat" key={`${item.label || "stat"}-${index}`}>
                  <div className="patient-hero-stat-label">{item.label}</div>
                  <div className="patient-hero-stat-value">{item.value}</div>
                  {item.note ? <div className="patient-hero-stat-note">{item.note}</div> : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {aside ? (
          <div className="patient-page-hero-aside">
            <div className="patient-page-hero-orb patient-page-hero-orb-one" aria-hidden="true" />
            <div className="patient-page-hero-orb patient-page-hero-orb-two" aria-hidden="true" />
            <div className="patient-page-hero-panel">{aside}</div>
          </div>
        ) : null}
      </section>
    </Reveal>
  );
}
