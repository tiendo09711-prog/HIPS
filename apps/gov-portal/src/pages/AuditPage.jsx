import React from 'react';
import Card from '../components/Card.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

function formatAuditValue(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '-';
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, item]) => item !== null && item !== undefined && item !== '');
    if (!entries.length) return '-';
    return entries.map(([key, item]) => `${key}: ${formatAuditValue(item)}`).join(' | ');
  }
  return String(value);
}

function formatAction(value) {
  const raw = String(value || '').trim();
  if (!raw) return '-';
  return raw.replaceAll('_', ' ');
}

function renderAuditActor(item) {
  const fullName = item.actor?.fullName || item.username || '-';
  const secondary = item.actor?.staffType || item.actor?.role || '';

  return (
    <div className="stack-sm">
      <div>{fullName}</div>
      {secondary ? <div className="muted">{secondary}</div> : null}
      {item.ip ? <div className="muted audit-code">{item.ip}</div> : null}
    </div>
  );
}

function renderAuditEntity(item) {
  return (
    <div className="stack-sm">
      <div>{item.entity || '-'}</div>
      {item.entityId ? <div className="muted audit-code">{String(item.entityId)}</div> : null}
      {item.revision ? <div className="muted">Lần sửa: {item.revision}</div> : null}
    </div>
  );
}

function renderAuditDetails(item) {
  const changes = Array.isArray(item.changes) ? item.changes : [];

  return (
    <div className="stack-sm">
      <div>{item.summary || '-'}</div>
      {changes.length ? (
        <details className="audit-details">
          <summary>{changes.length} thay đổi</summary>
          <div className="audit-change-list">
            {changes.map((change) => (
              <div key={change.field} className="audit-change-item">
                <div><strong>{change.label || change.field}</strong></div>
                <div className="muted">Trước: <span className="audit-code">{formatAuditValue(change.before)}</span></div>
                <div className="muted">Sau: <span className="audit-code">{formatAuditValue(change.after)}</span></div>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

export default function AuditPage({ data }) {
  const auditLogs = data?.auditLogs || [];
  const syncLogs = data?.syncLogs || [];

  return (
    <div className="stack-lg">
      <Card title="Audit log" subtitle="Theo dõi thao tác và hoạt động đồng bộ để phục vụ báo cáo quản lý">
        {auditLogs.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Action</th><th>Actor</th><th>Entity</th><th>Nội dung thay đổi</th><th>Thời gian</th></tr></thead>
              <tbody>
                {auditLogs.map((item) => (
                  <tr key={item._id}>
                    <td>{formatAction(item.action)}</td>
                    <td>{renderAuditActor(item)}</td>
                    <td>{renderAuditEntity(item)}</td>
                    <td>{renderAuditDetails(item)}</td>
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
