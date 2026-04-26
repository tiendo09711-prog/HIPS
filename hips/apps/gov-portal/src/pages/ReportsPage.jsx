import React, { useMemo, useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function formatNumber(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} đ`;
}

function toDateInput(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function createDefaultReportForm() {
  const now = new Date();
  return {
    reportType: "MONTHLY_SUMMARY",
    from: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`,
    to: toDateInput(now),
    status: "FINAL",
    notes: "",
  };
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

export default function ReportsPage({ items, summary, onFilter, onGenerate }) {
  const [filters, setFilters] = useState({ reportType: "", from: "", to: "" });
  const [reportForm, setReportForm] = useState(createDefaultReportForm);
  const [activePanel, setActivePanel] = useState("generate");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const listSectionRef = useRef(null);
  const panelSectionRef = useRef(null);
  const latestReport = items[0];

  const finalCount = useMemo(
    () => items.filter((item) => String(item.status || "").toUpperCase() === "FINAL").length,
    [items]
  );

  function scrollToSection(ref) {
    ref.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleOpenPanel(panel) {
    setActivePanel(panel);
    requestAnimationFrame(() => {
      scrollToSection(panelSectionRef);
    });
  }

  async function handleFilterSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      await onFilter(filters);
      requestAnimationFrame(() => {
        scrollToSection(listSectionRef);
      });
    } catch (err) {
      setError(err.message || "Không lọc được báo cáo.");
    }
  }

  async function handleGenerateSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setSubmitting(true);

    try {
      const item = await onGenerate(reportForm, filters);
      setMessage(`Đã tạo snapshot ${item?.reportType || reportForm.reportType} cho kỳ ${reportForm.from} -> ${reportForm.to}.`);
      setReportForm((prev) => ({ ...prev, notes: "" }));
    } catch (err) {
      setError(err.message || "Tạo snapshot báo cáo thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Periodic Reports"
        title="Báo cáo y tế định kỳ"
        compact
        className="news-hero"
        actions={
          <div className="gov-hero-actions">
            <button
              type="button"
              className={`btn primary${activePanel === "generate" ? "" : " gov-hero-secondary-btn"}`}
              onClick={() => handleOpenPanel("generate")}
            >
              Tạo báo cáo
            </button>
            <button
              type="button"
              className={`gov-filter-toggle${activePanel === "filter" ? " active" : ""}`}
              onClick={() => handleOpenPanel("filter")}
              aria-label="Mở bộ lọc báo cáo"
              title="Bộ lọc báo cáo"
            >
              <FilterIcon />
            </button>
          </div>
        }
        stats={[
          { label: "Số snapshot", value: formatNumber(summary?.count) },
          { label: "Báo cáo final", value: formatNumber(finalCount) },
          { label: "Tổng lượt khám", value: formatNumber(summary?.totalVisits) },
          { label: "Tổng doanh thu", value: formatMoney(summary?.totalRevenue) },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Báo cáo mới nhất</div>
            <div className="staff-hero-stat-value">{latestReport?.reportType || "N/A"}</div>
            <div className="staff-hero-stat-note">
              {latestReport ? `${latestReport.periodText || "-"} • ${latestReport.generatedAtText || "-"}` : "Chưa có snapshot nào"}
            </div>
          </div>
        }
      />

      <div ref={listSectionRef}>
        <Reveal delay={80}>
        <Card title="Danh sách snapshot báo cáo" actions={<span className="admin-summary-tag">{items.length} kết quả</span>}>
          {!items.length ? (
            <div className="admin-empty-state">Không có báo cáo phù hợp bộ lọc.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">{item.reportType || "REPORT"}</div>
                      <div className="admin-collapsible-title">{item.periodText || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.generatedAtText || "-"}</span>
                        <span>{formatNumber(item.metrics?.totalVisits)} lượt khám</span>
                        <span>{formatMoney(item.metrics?.revenue)}</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Loại báo cáo</div>
                        <div className="admin-detail-value">{item.reportType || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Kỳ báo cáo</div>
                        <div className="admin-detail-value">{item.periodText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Chu kỳ</div>
                        <div className="admin-detail-value">{item.periodType || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tổng lượt khám</div>
                        <div className="admin-detail-value">{formatNumber(item.metrics?.totalVisits)}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Ca nội trú</div>
                        <div className="admin-detail-value">{formatNumber(item.metrics?.admissions)}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Doanh thu</div>
                        <div className="admin-detail-value">{formatMoney(item.metrics?.revenue)}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tạo lúc</div>
                        <div className="admin-detail-value">{item.generatedAtText || "-"}</div>
                      </div>
                    </div>

                    {item.notes ? (
                      <div className="admin-rich-text">
                        <strong>Ghi chú</strong>
                        <div className="top-gap">{item.notes}</div>
                      </div>
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          )}
        </Card>
        </Reveal>
      </div>

      <div ref={panelSectionRef}>
        <Reveal delay={120}>
        <Card
          title={activePanel === "generate" ? "Tạo snapshot báo cáo" : "Bộ lọc báo cáo"}
          subtitle={
            activePanel === "generate"
              ? "Sinh nhanh snapshot báo cáo định kỳ từ dữ liệu hiện có của bệnh viện."
              : "Lọc danh sách snapshot theo loại báo cáo và khoảng thời gian."
          }
        >
          {activePanel === "generate" ? (
            <form className="form" onSubmit={handleGenerateSubmit}>
              <div className="gov-toolbar-grid">
                <div>
                  <label>Loại báo cáo</label>
                  <select
                    value={reportForm.reportType}
                    onChange={(event) => setReportForm((prev) => ({ ...prev, reportType: event.target.value }))}
                  >
                    <option value="DAILY_OPD">DAILY_OPD</option>
                    <option value="MONTHLY_SUMMARY">MONTHLY_SUMMARY</option>
                    <option value="EPIDEMIC">EPIDEMIC</option>
                  </select>
                </div>
                <div>
                  <label>Từ ngày</label>
                  <input
                    type="date"
                    value={reportForm.from}
                    onChange={(event) => setReportForm((prev) => ({ ...prev, from: event.target.value }))}
                  />
                </div>
                <div>
                  <label>Đến ngày</label>
                  <input
                    type="date"
                    value={reportForm.to}
                    onChange={(event) => setReportForm((prev) => ({ ...prev, to: event.target.value }))}
                  />
                </div>
                <div>
                  <label>Trạng thái</label>
                  <select
                    value={reportForm.status}
                    onChange={(event) => setReportForm((prev) => ({ ...prev, status: event.target.value }))}
                  >
                    <option value="FINAL">FINAL</option>
                    <option value="DRAFT">DRAFT</option>
                  </select>
                </div>
              </div>

              <div>
                <label>Ghi chú</label>
                <textarea
                  rows="3"
                  value={reportForm.notes}
                  onChange={(event) => setReportForm((prev) => ({ ...prev, notes: event.target.value }))}
                  placeholder="Ví dụ: Báo cáo nội bộ trước khi gửi liên thông"
                />
              </div>

              {message ? <div className="success-box">{message}</div> : null}
              {error ? <div className="error-box">{error}</div> : null}

              <div className="section-actions">
                <button className="btn primary" type="submit" disabled={submitting}>
                  {submitting ? "Đang tạo..." : "Tạo snapshot"}
                </button>
              </div>
            </form>
          ) : null}

          {activePanel === "filter" ? (
            <form className="gov-toolbar-form" onSubmit={handleFilterSubmit}>
              <div className="gov-toolbar-grid">
                <div>
                  <label>Loại báo cáo</label>
                  <select
                    value={filters.reportType}
                    onChange={(event) => setFilters((prev) => ({ ...prev, reportType: event.target.value }))}
                  >
                    <option value="">Tất cả</option>
                    <option value="DAILY_OPD">DAILY_OPD</option>
                    <option value="MONTHLY_SUMMARY">MONTHLY_SUMMARY</option>
                    <option value="EPIDEMIC">EPIDEMIC</option>
                  </select>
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
                    Lọc báo cáo
                  </button>
                </div>
              </div>

              {message ? <div className="success-box">{message}</div> : null}
              {error ? <div className="error-box">{error}</div> : null}
            </form>
          ) : null}
        </Card>
        </Reveal>
      </div>
    </div>
  );
}
