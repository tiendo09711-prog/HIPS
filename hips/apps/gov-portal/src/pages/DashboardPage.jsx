import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function formatNumber(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

export default function DashboardPage({ data }) {
  const totals = data?.totals || {};
  const latestReports = data?.latestReports || [];
  const latestSignals = data?.latestSignals || [];
  const latestSyncLogs = data?.latestSyncLogs || [];
  const latestReport = latestReports[0];
  const latestSync = latestSyncLogs[0];

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Government Reporting"
        title="Cổng báo cáo và dịch vụ công"
        compact
        className="audit-hero"
        actions={
          <>
            <Link className="btn primary" to="/reports">
              Xem báo cáo
            </Link>
            <Link className="btn" to="/exports">
              Xuất dữ liệu
            </Link>
          </>
        }
        stats={[
          { label: "Tổng lịch hẹn", value: formatNumber(totals.appointments) },
          { label: "Lượt khám hoàn tất", value: formatNumber(totals.finishedEncounters) },
          { label: "Bệnh án", value: formatNumber(totals.medicalRecords) },
          { label: "Snapshot báo cáo", value: formatNumber(totals.reportSnapshots) },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Lần đồng bộ gần nhất</div>
            <div className="staff-hero-stat-value">{latestSync ? "SYNC" : "-"}</div>
            <div className="staff-hero-stat-note">
              {latestSync
                ? `${latestSync.entity || "-"} • ${latestSync.createdAtText || "-"}`
                : "Chưa có bản ghi đồng bộ gần đây"}
            </div>
          </div>
        }
      />

      <div className="admin-kpi-grid">
        <Reveal delay={80}>
          <div className="admin-kpi-card">
            <div className="admin-kpi-title">Kết quả xét nghiệm</div>
            <div className="admin-kpi-value">{formatNumber(totals.labResults)}</div>
            <div className="admin-kpi-note">Theo dõi khối lượng xét nghiệm phục vụ tổng hợp tuyến trên.</div>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <div className="admin-kpi-card">
            <div className="admin-kpi-title">Đơn thuốc</div>
            <div className="admin-kpi-value">{formatNumber(totals.prescriptions)}</div>
            <div className="admin-kpi-note">Tổng số đơn thuốc đang có trong hệ thống báo cáo.</div>
          </div>
        </Reveal>
        <Reveal delay={160}>
          <div className="admin-kpi-card">
            <div className="admin-kpi-title">Tín hiệu dịch tễ mới</div>
            <div className="admin-kpi-value">{formatNumber(latestSignals.length)}</div>
            <div className="admin-kpi-note">Số bản ghi dịch tễ gần nhất cần được theo dõi thêm.</div>
          </div>
        </Reveal>
      </div>

      <div className="admin-overview-grid">
        <Reveal delay={200}>
          <Card
            title="Báo cáo định kỳ gần nhất"
            actions={latestReport ? <span className="admin-summary-tag">{latestReport.reportType || "REPORT"}</span> : null}
          >
            {!latestReports.length ? (
              <div className="admin-empty-state">Chưa có report snapshot.</div>
            ) : (
              <div className="gov-feature-list">
                {latestReports.map((item) => (
                  <div className="gov-feature-item" key={item._id}>
                    <div className="gov-feature-title">{item.reportType || "Báo cáo"}</div>
                    <div className="gov-feature-note">Kỳ báo cáo: {item.periodText || "-"}</div>
                    <div className="gov-feature-meta">
                      <span className="admin-chip">{item.generatedAtText || "-"}</span>
                      <span className="admin-chip">{formatNumber(item.metrics?.totalVisits)} lượt khám</span>
                      <span className="admin-chip">{formatNumber(item.metrics?.admissions)} ca nội trú</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>

        <Reveal delay={240}>
          <Card title="Tín hiệu dịch tễ gần nhất" >
            {!latestSignals.length ? (
              <div className="admin-empty-state">Chưa có dữ liệu dịch tễ.</div>
            ) : (
              <div className="gov-feature-list">
                {latestSignals.map((item) => (
                  <div className="gov-feature-item" key={item._id}>
                    <div className="gov-feature-title">{item.syndromeCode || "-"}</div>
                    <div className="gov-feature-note">Ngày ghi nhận: {item.dateText || "-"}</div>
                    <div className="gov-feature-meta">
                      <span className="admin-chip">{formatNumber(item.count)} ca</span>
                      {item.note ? <span className="admin-chip">{item.note}</span> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <Reveal delay={280}>
        <Card title="Nhật ký đồng bộ HIS gần nhất" actions={<span className="admin-summary-tag">{latestSyncLogs.length} log</span>}>
          {!latestSyncLogs.length ? (
            <div className="admin-empty-state">Chưa có sync log.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Hướng</th>
                    <th>Entity</th>
                    <th>Trạng thái</th>
                    <th>Thời gian</th>
                    <th>Lỗi</th>
                  </tr>
                </thead>
                <tbody>
                  {latestSyncLogs.map((item) => (
                    <tr key={item._id}>
                      <td>{item.direction || "-"}</td>
                      <td>{item.entity || "-"}</td>
                      <td>
                        <StatusBadge value={item.status} />
                      </td>
                      <td>{item.createdAtText || "-"}</td>
                      <td>{item.errorMessage || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
