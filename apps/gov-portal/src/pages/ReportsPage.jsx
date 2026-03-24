import React, { useState } from 'react';
import Card from '../components/Card.jsx';

export default function ReportsPage({ items, summary, onFilter }) {
  const [filters, setFilters] = useState({ reportType: '', from: '', to: '' });

  function handleSubmit(e) {
    e.preventDefault();
    onFilter(filters);
  }

  return (
    <div className="stack-lg">
      <Card title="Báo cáo y tế định kỳ" subtitle="Đọc từ collection reportSnapshots">
        <form className="form-inline" onSubmit={handleSubmit}>
          <div>
            <label>Loại báo cáo</label>
            <select value={filters.reportType} onChange={(e) => setFilters((p) => ({ ...p, reportType: e.target.value }))}>
              <option value="">Tất cả</option>
              <option value="DAILY_OPD">DAILY_OPD</option>
              <option value="MONTHLY_SUMMARY">MONTHLY_SUMMARY</option>
              <option value="EPIDEMIC">EPIDEMIC</option>
            </select>
          </div>
          <div>
            <label>Từ ngày</label>
            <input type="date" value={filters.from} onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))} />
          </div>
          <div>
            <label>Đến ngày</label>
            <input type="date" value={filters.to} onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))} />
          </div>
          <button className="btn primary">Lọc</button>
        </form>
      </Card>

      <div className="grid three-grid"></div>

      <Card title="Tóm tắt nhanh">
        <div className="grid stats-grid four-grid">
          <div className="stat-box"><div className="stat-label">Số snapshot</div><div className="stat-value">{summary?.count || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Tổng lượt khám</div><div className="stat-value">{summary?.totalVisits || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Tổng ca nội trú</div><div className="stat-value">{summary?.totalAdmissions || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Tổng doanh thu</div><div className="stat-value">{summary?.totalRevenue || 0}</div></div>
        </div>
      </Card>

      <Card title="Danh sách snapshot báo cáo">
        {items.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Loại</th><th>Kỳ báo cáo</th><th>Lượt khám</th><th>Ca nội trú</th><th>Doanh thu</th><th>Tạo lúc</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id}>
                    <td>{item.reportType || '-'}</td>
                    <td>{item.periodText || '-'}</td>
                    <td>{item.metrics?.totalVisits ?? '-'}</td>
                    <td>{item.metrics?.admissions ?? '-'}</td>
                    <td>{item.metrics?.revenue ?? '-'}</td>
                    <td>{item.generatedAtText || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="muted">Không có báo cáo phù hợp bộ lọc.</div>}
      </Card>
    </div>
  );
}
