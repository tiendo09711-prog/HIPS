import React, { useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function formatAuditValue(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "-";
  if (typeof value === "object") {
    const entries = Object.entries(value).filter(([, item]) => item !== null && item !== undefined && item !== "");
    if (!entries.length) return "-";
    return entries.map(([key, item]) => `${key}: ${formatAuditValue(item)}`).join(" | ");
  }
  return String(value);
}

function formatAction(value) {
  const raw = String(value || "").trim();
  if (!raw) return "-";
  return raw.replaceAll("_", " ");
}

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

function renderAuditActor(item) {
  const fullName = item.actor?.fullName || item.username || "-";
  const secondary = item.actor?.staffType || item.actor?.role || "";

  return (
    <div className="stack-sm">
      <div>{fullName}</div>
      {secondary ? <div className="muted">{secondary}</div> : null}
      {item.ip ? <div className="gov-code">{item.ip}</div> : null}
    </div>
  );
}

export default function AuditPage({ data, onFilterSync, onRetrySync }) {
  const auditLogs = data?.auditLogs || [];
  const syncLogs = data?.syncLogs || [];
  const syncSummary = data?.syncSummary || {};
  const errorSyncCount = syncLogs.filter((item) => ["FAILED", "ERROR"].includes(String(item.status || "").toUpperCase())).length;
  const latestAudit = auditLogs[0];
  const [filters, setFilters] = useState({
    syncDataset: "",
    syncStatus: "",
    syncDirection: "",
    limit: "20",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState("");
  const syncSectionRef = useRef(null);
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

  async function handleFilterSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      await onFilterSync({
        syncDataset: filters.syncDataset,
        syncStatus: filters.syncStatus,
        syncDirection: filters.syncDirection,
        limit: Number(filters.limit || 20),
      });
      setMessage("Đã cập nhật danh sách sync log theo bộ lọc hiện tại.");
      requestAnimationFrame(() => {
        scrollToSection(syncSectionRef);
      });
    } catch (err) {
      setError(err.message || "Không lọc được sync log.");
    }
  }

  async function handleRetrySync(id) {
    setMessage("");
    setError("");
    setRetryingId(id);

    try {
      const item = await onRetrySync(id, {
        syncDataset: filters.syncDataset,
        syncStatus: filters.syncStatus,
        syncDirection: filters.syncDirection,
        limit: Number(filters.limit || 20),
      });
      setMessage(
        item?.status === "SUCCESS"
          ? "Đã retry đồng bộ thành công."
          : "Đã tạo log retry nhưng đồng bộ vẫn lỗi do chưa có dữ liệu hợp lệ."
      );
      requestAnimationFrame(() => {
        scrollToSection(syncSectionRef);
      });
    } catch (err) {
      setError(err.message || "Retry sync thất bại.");
    } finally {
      setRetryingId("");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Audit & Sync"
        title="Đồng bộ và nhật ký hệ thống"
        compact
        className="audit-hero"
        actions={
          <div className="gov-hero-actions">
            <button type="button" className="btn primary" onClick={() => scrollToSection(syncSectionRef)}>
              Sync log
            </button>
            <button
              type="button"
              className="gov-filter-toggle"
              onClick={handleOpenFilter}
              aria-label="Mở bộ lọc sync log"
              title="Bộ lọc sync log"
            >
              <FilterIcon />
            </button>
          </div>
        }
        stats={[
          { label: "Audit log", value: formatNumber(auditLogs.length) },
          { label: "Sync log", value: formatNumber(syncSummary.total || syncLogs.length) },
          { label: "Sync lỗi", value: formatNumber(errorSyncCount) },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Bản ghi mới nhất</div>
            <div className="staff-hero-stat-value">{latestAudit?.entity || "-"}</div>
            <div className="staff-hero-stat-note">
              {latestAudit ? `${formatAction(latestAudit.action)} • ${latestAudit.createdAtText || "-"}` : "Chưa có audit log"}
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Audit log" actions={<span className="admin-summary-tag">{auditLogs.length} log</span>}>
          {!auditLogs.length ? (
            <div className="admin-empty-state">Chưa có audit log.</div>
          ) : (
            <div>
              {auditLogs.map((item) => {
                const changes = Array.isArray(item.changes) ? item.changes : [];

                return (
                  <details className="admin-collapsible" key={item._id}>
                    <summary className="admin-collapsible-summary">
                      <div className="admin-collapsible-main">
                        <div className="admin-collapsible-eyebrow">{item.entity || "ENTITY"}</div>
                        <div className="admin-collapsible-title">{formatAction(item.action)}</div>
                        <div className="admin-collapsible-meta">
                          <span>{item.createdAtText || "-"}</span>
                          <span>{item.summary || "Không có mô tả"}</span>
                        </div>
                      </div>
                      <div className="admin-collapsible-side">{renderAuditActor(item)}</div>
                    </summary>

                    <div className="admin-collapsible-content">
                      <div className="admin-detail-grid">
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Action</div>
                          <div className="admin-detail-value">{formatAction(item.action)}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Actor</div>
                          <div className="admin-detail-value">{renderAuditActor(item)}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Entity</div>
                          <div className="admin-detail-value">{item.entity || "-"}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Entity ID</div>
                          <div className="admin-detail-value">
                            <span className="gov-code">{String(item.entityId || "-")}</span>
                          </div>
                        </div>
                      </div>

                      <div className="admin-rich-text">
                        <strong>Tóm tắt</strong>
                        <div className="top-gap">{item.summary || "-"}</div>
                      </div>

                      {changes.length ? (
                        <div className="admin-section-grid">
                          {changes.map((change, index) => (
                            <div className="admin-detail-block" key={`${item._id}-change-${index}`}>
                              <div className="admin-detail-label">{change.label || change.field || "Field"}</div>
                              <div className="admin-detail-value">Trước: {formatAuditValue(change.before)}</div>
                              <div className="admin-detail-value">Sau: {formatAuditValue(change.after)}</div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </Card>
      </Reveal>

      <div ref={syncSectionRef}>
        <Reveal delay={110}>
          <Card title="Sync log" actions={<span className="admin-summary-tag">{syncLogs.length} log</span>}>
            {message ? <div className="success-box">{message}</div> : null}
            {error ? <div className="error-box">{error}</div> : null}

            {!syncLogs.length ? (
              <div className="admin-empty-state">Chưa có sync log.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Dataset</th>
                      <th>Direction</th>
                      <th>Status</th>
                      <th>Thông điệp</th>
                      <th>Retry</th>
                      <th>Thời gian</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {syncLogs.map((item) => {
                      const isRetryable = ["FAILED", "ERROR"].includes(String(item.status || "").toUpperCase());

                      return (
                        <tr key={item._id}>
                          <td>{item.dataset || item.entity || "-"}</td>
                          <td>{item.direction || "-"}</td>
                          <td>
                            <StatusBadge value={item.status} />
                          </td>
                          <td>{item.errorMessage || item.message || "-"}</td>
                          <td>{formatNumber(item.retryCount || 0)}</td>
                          <td>{item.createdAtText || item.finishedAtText || "-"}</td>
                          <td>
                            {isRetryable ? (
                              <button
                                className="btn"
                                type="button"
                                onClick={() => handleRetrySync(item._id)}
                                disabled={retryingId === item._id}
                              >
                                {retryingId === item._id ? "Đang retry..." : "Retry"}
                              </button>
                            ) : (
                              <span className="muted">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <div ref={panelSectionRef}>
        <Reveal delay={140}>
          <Card title="Bộ lọc sync log" subtitle="Lọc nhanh danh sách đồng bộ theo dataset, trạng thái, hướng và số dòng hiển thị.">
            <form className="gov-toolbar-form" onSubmit={handleFilterSubmit}>
              <div className="gov-toolbar-grid">
                <div>
                  <label>Dataset</label>
                  <select
                    value={filters.syncDataset}
                    onChange={(event) => setFilters((prev) => ({ ...prev, syncDataset: event.target.value }))}
                  >
                    <option value="">Tất cả</option>
                    <option value="appointments">appointments</option>
                    <option value="encounters">encounters</option>
                    <option value="labs">labs</option>
                    <option value="payments">payments</option>
                  </select>
                </div>
                <div>
                  <label>Trạng thái</label>
                  <select
                    value={filters.syncStatus}
                    onChange={(event) => setFilters((prev) => ({ ...prev, syncStatus: event.target.value }))}
                  >
                    <option value="">Tất cả</option>
                    <option value="SUCCESS">SUCCESS</option>
                    <option value="FAILED">FAILED</option>
                    <option value="ERROR">ERROR</option>
                  </select>
                </div>
                <div>
                  <label>Hướng</label>
                  <select
                    value={filters.syncDirection}
                    onChange={(event) => setFilters((prev) => ({ ...prev, syncDirection: event.target.value }))}
                  >
                    <option value="">Tất cả</option>
                    <option value="OUTBOUND">OUTBOUND</option>
                    <option value="INBOUND">INBOUND</option>
                  </select>
                </div>
                <div>
                  <label>Số dòng</label>
                  <select value={filters.limit} onChange={(event) => setFilters((prev) => ({ ...prev, limit: event.target.value }))}>
                    <option value="20">20</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </select>
                </div>
              </div>

              <div className="section-actions">
                <button className="btn primary" type="submit">
                  Lọc sync log
                </button>
              </div>
            </form>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
