import React from "react";
import Card from "../components/Card.jsx";

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "-";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function AuditPage({ items }) {
  return (
    <Card title="Audit log" subtitle="Admin theo dõi thay đổi nghiệp vụ và lịch sử cập nhật bệnh án">
      {!items?.length ? (
        <div className="muted">Chưa có audit log.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Actor</th>
                <th>Entity</th>
                <th>Summary</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.action || "-"}</td>
                  <td>{item.actor?.fullName || item.actor?.username || "-"}</td>
                  <td>{item.entity || "-"}</td>
                  <td>
                    <div>{item.summary || "-"}</div>
                    {item.changedFields?.length ? <div className="muted">{formatValue(item.changedFields)}</div> : null}
                  </td>
                  <td>{item.createdAt ? new Date(item.createdAt).toLocaleString("vi-VN") : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
