import React, { useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { govApi } from "../api/govApi.js";

function formatNumber(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

export default function ExportsPage({ data, onSend }) {
  const exports = data?.exports || [];
  const latestMappings = data?.externalMappings || [];
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sendingDataset, setSendingDataset] = useState("");
  const datasetSectionRef = useRef(null);
  const mappingSectionRef = useRef(null);

  function scrollToSection(ref) {
    ref.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function handleSend(dataset) {
    setMessage("");
    setError("");
    setSendingDataset(dataset);

    try {
      const item = await onSend(dataset);
      setMessage(
        item?.status === "SUCCESS"
          ? `Đã ghi nhận gửi liên thông cho dataset ${dataset}.`
          : `Dataset ${dataset} đã được ghi log lỗi để theo dõi hoặc retry.`
      );
      requestAnimationFrame(() => {
        scrollToSection(datasetSectionRef);
      });
    } catch (err) {
      setError(err.message || "Gửi liên thông thất bại.");
      requestAnimationFrame(() => {
        scrollToSection(datasetSectionRef);
      });
    } finally {
      setSendingDataset("");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Data Export"
        title="Xuất và gửi dữ liệu liên thông"
        compact
        className="schedules-hero"
        actions={
          <div className="gov-hero-actions">
            <button type="button" className="btn primary" onClick={() => scrollToSection(datasetSectionRef)}>
              Gói dữ liệu
            </button>
            <button
              type="button"
              className="btn gov-hero-secondary-btn"
              onClick={() => scrollToSection(mappingSectionRef)}
            >
              Ánh xạ HIS
            </button>
          </div>
        }
        stats={[
          { label: "Lịch hẹn", value: formatNumber(data?.totals?.appointments) },
          { label: "Lượt khám", value: formatNumber(data?.totals?.encounters) },
          { label: "Xét nghiệm", value: formatNumber(data?.totals?.labs) },
          { label: "Thanh toán", value: formatNumber(data?.totals?.payments) },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Bộ dữ liệu sẵn sàng</div>
            <div className="staff-hero-stat-value">{exports.length}</div>
            <div className="staff-hero-stat-note">{latestMappings.length} ánh xạ mã gần nhất</div>
          </div>
        }
      />

      <div ref={datasetSectionRef}>
        <Reveal delay={80}>
          <Card title="Danh sách gói xuất dữ liệu" actions={<span className="admin-summary-tag">{exports.length} dataset</span>}>
            {message ? <div className="success-box">{message}</div> : null}
            {error ? <div className="error-box">{error}</div> : null}

            {!exports.length ? (
              <div className="admin-empty-state">Chưa có gói dữ liệu để xuất.</div>
            ) : (
              <div>
                {exports.map((item) => (
                  <details className="admin-collapsible" key={item.key}>
                    <summary className="admin-collapsible-summary">
                      <div className="admin-collapsible-main">
                        <div className="admin-collapsible-eyebrow">{item.key}</div>
                        <div className="admin-collapsible-title">{item.fileName}</div>
                        <div className="admin-collapsible-meta">
                          <span>{item.description}</span>
                          <span>{formatNumber(item.count)} bản ghi</span>
                          {item.lastSentAtText ? <span>Gửi gần nhất: {item.lastSentAtText}</span> : null}
                        </div>
                      </div>
                      <div className="admin-collapsible-side">
                        <StatusBadge value={item.status} />
                      </div>
                    </summary>

                    <div className="admin-collapsible-content">
                      <div className="admin-detail-grid">
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Tệp</div>
                          <div className="admin-detail-value">{item.fileName}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Mô tả</div>
                          <div className="admin-detail-value">{item.description}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Số bản ghi</div>
                          <div className="admin-detail-value">{formatNumber(item.count)}</div>
                        </div>
                        <div className="admin-detail-block">
                          <div className="admin-detail-label">Trạng thái liên thông</div>
                          <div className="admin-detail-value">
                            <StatusBadge value={item.status} />
                          </div>
                        </div>
                      </div>

                      {item.lastMessage ? (
                        <div className="admin-form-hint">
                          {item.lastSentAtText ? `${item.lastSentAtText} • ` : ""}
                          {item.lastMessage}
                        </div>
                      ) : null}

                      <div className="gov-table-actions">
                        <a className="btn" href={govApi.getExportDownloadUrl(item.key)}>
                          Tải CSV
                        </a>
                        <button
                          className="btn primary"
                          type="button"
                          onClick={() => handleSend(item.key)}
                          disabled={sendingDataset === item.key}
                        >
                          {sendingDataset === item.key ? "Đang gửi..." : "Gửi liên thông"}
                        </button>
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <div ref={mappingSectionRef}>
        <Reveal delay={130}>
          <Card
            title="Ánh xạ mã với HIS gần nhất"
            subtitle="Đối chiếu nhanh mã nội bộ của bệnh viện với mã dữ liệu từ hệ thống ngoài."
            actions={<span className="admin-summary-tag">{latestMappings.length} mapping</span>}
          >
            {!latestMappings.length ? (
              <div className="admin-empty-state">Chưa có external mapping.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>System</th>
                      <th>Entity</th>
                      <th>Local ID</th>
                      <th>External ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestMappings.map((item) => (
                      <tr key={item._id}>
                        <td>{item.system || item.sourceSystem || "-"}</td>
                        <td>{item.entity || item.localCollection || "-"}</td>
                        <td>
                          <span className="gov-code">{item.localId || "-"}</span>
                        </td>
                        <td>
                          <span className="gov-code">{item.externalId || item.externalCode || "-"}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
