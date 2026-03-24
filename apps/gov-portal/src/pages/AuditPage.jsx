import React from 'react';
import Card from '../components/Card.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function AuditPage({ data }) {
  const auditLogs = data?.auditLogs || [];
  const syncLogs = data?.syncLogs || [];

  return (
    <div className="stack-lg">
      <Card title="Audit log" subtitle="Theo dõi thao tác và hoạt động đồng bộ để phục vụ báo cáo quản lý">
        {auditLogs.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Action</th><th>Entity</th><th>Entity ID</th><th>IP</th><th>Thời gian</th></tr></thead>
              <tbody>
                {auditLogs.map((item) => (
                  <tr key={item._id}>
                    <td>{item.action || '-'}</td>
                    <td>{item.entity || '-'}</td>
                    <td>{item.entityId || '-'}</td>
                    <td>{item.ip || '-'}</td>
                    <td>{item.createdAtText || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="muted">Chưa có audit log.</div>}
      </Card>

      <Card title="Sync log">
        {syncLogs.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Direction</th><th>Entity</th><th>Entity ID</th><th>Status</th><th>Error</th><th>Thời gian</th></tr></thead>
              <tbody>
                {syncLogs.map((item) => (
                  <tr key={item._id}>
                    <td>{item.direction || '-'}</td>
                    <td>{item.entity || '-'}</td>
                    <td>{item.entityId || '-'}</td>
                    <td><StatusBadge value={item.status} /></td>
                    <td>{item.errorMessage || '-'}</td>
                    <td>{item.createdAtText || '-'}</td>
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
