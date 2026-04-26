import React, { useState } from "react";

export default function CollapsibleRecord({
  title,
  subtitle,
  badges,
  meta,
  summaryActions,
  children,
  defaultOpen = false,
  onOpen,
  hideSubtitleWhenOpen = false,
}) {
  const [openedOnce, setOpenedOnce] = useState(defaultOpen);
  const className = `record-box collapsible-record${hideSubtitleWhenOpen ? " collapsible-record-hide-subtitle-when-open" : ""}`;

  function handleToggle(event) {
    if (!event.currentTarget.open || openedOnce) return;
    setOpenedOnce(true);
    onOpen?.();
  }

  return (
    <details className={className} defaultOpen={defaultOpen} onToggle={handleToggle}>
      <summary className="collapsible-record-summary">
        <div className="collapsible-record-main">
          <div className="collapsible-record-title">{title}</div>
          {subtitle ? <div className="collapsible-record-subtitle">{subtitle}</div> : null}
          {meta ? <div className="collapsible-record-meta">{meta}</div> : null}
        </div>

        <div className="collapsible-record-side">
          {summaryActions ? (
            <div
              className="collapsible-record-actions"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              {summaryActions}
            </div>
          ) : null}
          {badges ? <div className="row auto-fit">{badges}</div> : null}
          <span className="collapsible-record-toggle">Chi tiết</span>
        </div>
      </summary>

      <div className="collapsible-record-content">{children}</div>
    </details>
  );
}
