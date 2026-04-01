import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { govApi } from "../api/govApi.js";

export default function ExportsPage({ data }) {
  const exports = data?.exports || [];
  const latestMappings = data?.externalMappings || [];

  return (
    <div className="stack-lg">
      <Card title="Tóm tắt xuất dữ liệu" subtitle="Portal gov có thể tải file CSV chuẩn hóa và đối chiếu mapping với HIS">
        <div className="grid stats-grid four-grid">
          <div className="stat-box"><div className="stat-label">Lịch hẹn</div><div className="stat-value">{data?.totals?.appointments || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Lần khám</div><div className="stat-value">{data?.totals?.encounters || 0}</div></div>
          <div className="stat-box"><div className="stat-label">KQ xét nghiệm</div><div className="stat-value">{data?.totals?.labs || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Thanh toán</div><div className="stat-value">{data?.totals?.payments || 0}</div></div>
        </div>
      </Card>

      <Card title="Danh sách gói xuất dữ liệu">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Tệp</th><th>Mô tả</th><th>Số bản ghi</th><th>Trạng thái</th><th>Tải về</th></tr></thead>
            <tbody>
              {exports.map((item) => (
                <tr key={item.key}>
                  <td>{item.fileName}</td>
                  <td>{item.description}</td>
                  <td>{item.count}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>
                    <a className="btn" href={govApi.getExportDownloadUrl(item.key)}>
                      Tải CSV
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Ánh xạ mã với HIS gần nhất">
        {latestMappings.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>System</th><th>Entity</th><th>Local ID</th><th>External ID</th></tr></thead>
              <tbody>
                {latestMappings.map((item) => (
                  <tr key={item._id}>
                    <td>{item.system || "-"}</td>
                    <td>{item.entity || "-"}</td>
                    <td>{item.localId || "-"}</td>
                    <td>{item.externalId || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="muted">Chưa có external mapping.</div>}
      </Card>
    </div>
  );
}
