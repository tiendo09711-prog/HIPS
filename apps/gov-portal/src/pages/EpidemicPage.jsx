import React, { useState } from 'react';
import Card from '../components/Card.jsx';

export default function EpidemicPage({ items, summary, onFilter }) {
  const [filters, setFilters] = useState({ syndromeCode: '', from: '', to: '' });

  function handleSubmit(e) {
    e.preventDefault();
    onFilter(filters);
  }

  return (
    <div className="stack-lg">
      <Card title="Báo cáo dịch tễ" subtitle="Đọc từ collection epidemicSignals">
        <form className="form-inline" onSubmit={handleSubmit}>
          <div>
            <label>Mã hội chứng</label>
            <input value={filters.syndromeCode} onChange={(e) => setFilters((p) => ({ ...p, syndromeCode: e.target.value }))} placeholder="VD: ILI, SARI" />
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

      <Card title="Tổng hợp nhanh">
        <div className="grid stats-grid three-col">
          <div className="stat-box"><div className="stat-label">Số tín hiệu</div><div className="stat-value">{summary?.count || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Tổng số ca</div><div className="stat-value">{summary?.totalCases || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Nhóm bệnh nổi bật</div><div className="stat-value smaller">{summary?.topSyndrome || '-'}</div></div>
        </div>
      </Card>

      <Card title="Chi tiết tín hiệu dịch tễ">
        {items.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Ngày</th><th>Mã hội chứng</th><th>Số ca</th><th>Ghi chú</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id}>
                    <td>{item.dateText || '-'}</td>
                    <td>{item.syndromeCode || '-'}</td>
                    <td>{item.count || 0}</td>
                    <td>{item.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="muted">Không có dữ liệu dịch tễ phù hợp.</div>}
      </Card>
    </div>
  );
}
