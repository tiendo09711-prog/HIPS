import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { govApi } from "../api/govApi.js";

export default function ExportsPage({ data }) {
  const exports = data?.exports || [];
  const latestMappings = data?.externalMappings || [];

  return (
    <div className="stack-lg">
      <Card title="Tom tat xuat du lieu" subtitle="Portal gov co the tai file CSV chuan hoa va doi chieu mapping voi HIS">
        <div className="grid stats-grid four-grid">
          <div className="stat-box"><div className="stat-label">Lich hen</div><div className="stat-value">{data?.totals?.appointments || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Lan kham</div><div className="stat-value">{data?.totals?.encounters || 0}</div></div>
          <div className="stat-box"><div className="stat-label">KQ xet nghiem</div><div className="stat-value">{data?.totals?.labs || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Thanh toan</div><div className="stat-value">{data?.totals?.payments || 0}</div></div>
        </div>
      </Card>

      <Card title="Danh sach goi xuat du lieu">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Tep</th><th>Mo ta</th><th>So ban ghi</th><th>Trang thai</th><th>Tai ve</th></tr></thead>
            <tbody>
              {exports.map((item) => (
                <tr key={item.key}>
                  <td>{item.fileName}</td>
                  <td>{item.description}</td>
                  <td>{item.count}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>
                    <a className="btn" href={govApi.getExportDownloadUrl(item.key)}>
                      Tai CSV
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Anh xa ma voi HIS gan nhat">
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
        ) : <div className="muted">Chua co external mapping.</div>}
      </Card>
    </div>
  );
}
