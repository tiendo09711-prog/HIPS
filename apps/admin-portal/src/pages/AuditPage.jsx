import React from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "-";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

export default function AuditPage({ items }) {
  const latestItem = items?.[0];
  const entityCount = new Set((items || []).map((item) => item.entity).filter(Boolean)).size;

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Observability"
        title="Audit log"
        description="Theo dõi thay đổi nghiệp vụ và lịch sử cập nhật ở giao diện gọn hơn, mở từng log để đọc nội dung chi tiết khi cần."
        stats={[
          { label: "Tổng log", value: items?.length || 0 },
          { label: "Thực thể", value: entityCount },
          { label: "Có thay đổi trường", value: (items || []).filter((item) => item.changedFields?.length).length },
          { label: "Bản ghi mới nhất", value: latestItem ? "1" : "0" },
        ]}
        aside={
          latestItem ? (
            <div className="admin-aside-list">
              <div className="admin-aside-item">
                <div className="admin-aside-label">Action mới nhất</div>
                <div className="admin-aside-value">{latestItem.action || "-"}</div>
              </div>
              <div className="admin-aside-item">
                <div className="admin-aside-label">Actor</div>
                <div className="admin-aside-value">{latestItem.actor?.fullName || latestItem.actor?.username || "-"}</div>
              </div>
            </div>
          ) : null
        }
      />

      <Reveal delay={80}>
        <Card title="Nhật ký thay đổi" subtitle="Mỗi dòng là một mục rút gọn, bấm để xem phần summary và trường thay đổi">
          {!items?.length ? (
            <div className="admin-empty-state">Chưa có audit log.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">{item.entity || "ENTITY"}</div>
                      <div className="admin-collapsible-title">{item.action || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.actor?.fullName || item.actor?.username || "-"}</span>
                        <span>{item.createdAt ? new Date(item.createdAt).toLocaleString("vi-VN") : "-"}</span>
                      </div>
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Entity</div>
                        <div className="admin-detail-value">{item.entity || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Actor</div>
                        <div className="admin-detail-value">{item.actor?.fullName || item.actor?.username || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Thời gian</div>
                        <div className="admin-detail-value">{item.createdAt ? new Date(item.createdAt).toLocaleString("vi-VN") : "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Changed fields</div>
                        <div className="admin-detail-value">{formatValue(item.changedFields)}</div>
                      </div>
                    </div>

                    <div className="admin-rich-text">
                      <strong>Summary</strong>
                      <div className="top-gap">{item.summary || "-"}</div>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
