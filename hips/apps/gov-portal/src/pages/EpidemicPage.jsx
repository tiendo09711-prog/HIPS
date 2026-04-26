import React, { useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function formatNumber(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="gov-action-icon">
      <path
        d="M3.75 5.25A.75.75 0 0 1 4.5 4.5h15a.75.75 0 0 1 .53 1.28l-5.28 5.28v6.19a.75.75 0 0 1-1.11.66l-3-1.64a.75.75 0 0 1-.39-.66v-4.55L3.97 5.78a.75.75 0 0 1-.22-.53Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function EpidemicPage({ items, summary, onFilter }) {
  const [filters, setFilters] = useState({ syndromeCode: "", from: "", to: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const listSectionRef = useRef(null);
  const panelSectionRef = useRef(null);

  function scrollToSection(ref) {
    ref.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleOpenFilter() {
    requestAnimationFrame(() => {
      scrollToSection(panelSectionRef);
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      await onFilter(filters);
      setMessage("Đã cập nhật danh sách tín hiệu theo bộ lọc hiện tại.");
      requestAnimationFrame(() => {
        scrollToSection(listSectionRef);
      });
    } catch (err) {
      setError(err.message || "Không lọc được tín hiệu dịch tễ.");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Epidemic Signals"
        title="Báo cáo dịch tễ"
        compact
        className="audit-hero"
        actions={
          <div className="gov-hero-actions">
            <button
              type="button"
              className="gov-filter-toggle"
              onClick={handleOpenFilter}
              aria-label="Mở bộ lọc dịch tễ"
              title="Bộ lọc dịch tễ"
            >
              <FilterIcon />
            </button>
          </div>
        }
        stats={[
          { label: "Số tín hiệu", value: formatNumber(summary?.count) },
          { label: "Tổng số ca", value: formatNumber(summary?.totalCases) },
          { label: "Nhóm bệnh nổi bật", value: summary?.topSyndrome || "-" },
          { label: "Cảnh báo cao", value: formatNumber(summary?.highAlerts) },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Mã hội chứng đang lọc</div>
            <div className="staff-hero-stat-value">{filters.syndromeCode || "ALL"}</div>
            <div className="staff-hero-stat-note">
              {filters.from || filters.to ? `${filters.from || "..."} -> ${filters.to || "..."}` : "Toàn bộ dữ liệu hiện có"}
            </div>
          </div>
        }
      />

      <div ref={listSectionRef}>
        <Reveal delay={80}>
          <Card title="Chi tiết tín hiệu dịch tễ" actions={<span className="admin-summary-tag">{items.length} bản ghi</span>}>
            {!items.length ? (
              <div className="admin-empty-state">Không có dữ liệu dịch tễ phù hợp.</div>
            ) : (
              <div>
                {items.map((item) => (
                  <details className="admin-collapsible" key={item._id}>
                    <summary className="admin-collapsible-summary">
                      <div className="admin-collapsible-main">
                        <div className="admin-collapsible-eyebrow">Signal</div>
                        <div className="admin-collapsible-title">{item.syndromeCode || "-"}</div>
                        <div className="admin-collapsible-meta">
                          <span>{item.dateText || "-"}</span>
                          <span>{formatNumber(item.count)} ca</span>
                          {item.note ? <span>{item.note}</span> : null}
                        </div>
                      </div>
                      <div className="admin-collapsible-side">
                        <StatusBadge value={item.alertLevel || "LOW"} />
                      </div>
                    </summary>

                    <div className="admin-collapsible-content">
                      <div className="admin-detail-grid">
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Ngày</div>
                          <div className="admin-detail-value">{item.dateText || "-"}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Mã hội chứng</div>
                          <div className="admin-detail-value">{item.syndromeCode || "-"}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Số ca</div>
                          <div className="admin-detail-value">{formatNumber(item.count)}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Mức cảnh báo</div>
                          <div className="admin-detail-value">
                            <StatusBadge value={item.alertLevel || "LOW"} />
                          </div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Ghi chú</div>
                          <div className="admin-detail-value">{item.note || "-"}</div>
                        </div>
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <div ref={panelSectionRef}>
        <Reveal delay={130}>
          <Card
            title="Bộ lọc dịch tễ"
            subtitle="Lọc nhanh tín hiệu theo mã hội chứng và khoảng thời gian theo dõi."
          >
            <form className="gov-toolbar-form" onSubmit={handleSubmit}>
              <div className="gov-toolbar-grid">
                <div>
                  <label>Mã hội chứng</label>
                  <input
                    value={filters.syndromeCode}
                    onChange={(event) => setFilters((prev) => ({ ...prev, syndromeCode: event.target.value }))}
                    placeholder="VD: ILI, SARI"
                  />
                </div>
                <div>
                  <label>Từ ngày</label>
                  <input
                    type="date"
                    value={filters.from}
                    onChange={(event) => setFilters((prev) => ({ ...prev, from: event.target.value }))}
                  />
                </div>
                <div>
                  <label>Đến ngày</label>
                  <input
                    type="date"
                    value={filters.to}
                    onChange={(event) => setFilters((prev) => ({ ...prev, to: event.target.value }))}
                  />
                </div>
                <div className="gov-filter-actions">
                  <button className="btn primary" type="submit">
                    Lọc tín hiệu
                  </button>
                </div>
              </div>

              {message ? <div className="success-box">{message}</div> : null}
              {error ? <div className="error-box">{error}</div> : null}
            </form>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
