import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/Card.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function DashboardPage({ data }) {
  const totals = data?.totals || {};
  const latestReports = data?.latestReports || [];
  const latestSignals = data?.latestSignals || [];
  const latestSyncLogs = data?.latestSyncLogs || [];

  return (
    <div className="stack-lg">
      <Card
        title="Tổng quan cổng dịch vụ công & báo cáo"
        subtitle="Khớp kế hoạch: thống kê hoạt động khám chữa bệnh, báo cáo dịch tễ, báo cáo định kỳ, xuất file báo cáo"
        actions={[
          <Link key="reports" className="btn primary" to="/reports">Xem báo cáo</Link>,
          <Link key="exports" className="btn" to="/exports">Xuất dữ liệu</Link>,
        ]}
      >
        <div className="grid stats-grid six-grid">
          <div className="stat-box"><div className="stat-label">Tổng lịch hẹn</div><div className="stat-value">{totals.appointments || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Lượt khám hoàn tất</div><div className="stat-value">{totals.finishedEncounters || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Bệnh án</div><div className="stat-value">{totals.medicalRecords || 0}</div></div>
          <div className="stat-box"><div className="stat-label">KQ xét nghiệm</div><div className="stat-value">{totals.labResults || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Đơn thuốc</div><div className="stat-value">{totals.prescriptions || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Snapshot báo cáo</div><div className="stat-value">{totals.reportSnapshots || 0}</div></div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Báo cáo định kỳ gần nhất">
          {latestReports.length ? (
            <div className="list-rows">
              {latestReports.map((item) => (
                <div key={item._id} className="record-box">
                  <div><strong>{item.reportType || 'Báo cáo'}</strong></div>
                  <div>Kỳ báo cáo: {item.periodText || '-'}</div>
                  <div>Tạo lúc: {item.generatedAtText || '-'}</div>
                </div>
              ))}
            </div>
          ) : <div className="muted">Chưa có report snapshot.</div>}
        </Card>

        <Card title="Tín hiệu dịch tễ gần nhất">
          {latestSignals.length ? (
            <div className="list-rows">
              {latestSignals.map((item) => (
                <div key={item._id} className="record-box">
                  <div><strong>{item.syndromeCode || '-'}</strong></div>
                  <div>Ngày: {item.dateText || '-'}</div>
                  <div>Số ca: {item.count || 0}</div>
                </div>
              ))}
            </div>
          ) : <div className="muted">Chưa có dữ liệu dịch tễ.</div>}
        </Card>
      </div>

      <Card title="Nhật ký đồng bộ HIS gần nhất">
        {latestSyncLogs.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Hướng</th><th>Entity</th><th>Trạng thái</th><th>Thời gian</th><th>Lỗi</th></tr></thead>
              <tbody>
                {latestSyncLogs.map((item) => (
                  <tr key={item._id}>
                    <td>{item.direction || '-'}</td>
                    <td>{item.entity || '-'}</td>
                    <td><StatusBadge value={item.status} /></td>
                    <td>{item.createdAtText || '-'}</td>
                    <td>{item.errorMessage || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="muted">Chưa có sync log.</div>}
      </Card>
    </div>
  );
}
