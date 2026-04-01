import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function summarizeChannels(deliveries = []) {
  if (!deliveries.length) return "-";
  return deliveries.map((item) => `${item.channel}: ${item.status}`).join(" | ");
}

export default function NotificationsPage({ items, onMarkRead }) {
  const [loadingId, setLoadingId] = useState("");
  const [error, setError] = useState("");

  async function handleMarkRead(id) {
    if (!onMarkRead) return;
    setLoadingId(id);
    setError("");
    try {
      await onMarkRead(id);
    } catch (err) {
      setError(err.message || "Khong the cap nhat trang thai thong bao");
    } finally {
      setLoadingId("");
    }
  }

  return (
    <Card title="Thong bao tu dong" subtitle="Xac nhan dat lich, reminder, ket qua xet nghiem va don thuoc san sang">
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chua co thong bao nao.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => (
            <div className="record-box" key={item._id}>
              <div className="row between">
                <div className="stack-sm">
                  <div className="row">
                    <span className="badge">{item.type || "NOTICE"}</span>
                    <StatusBadge value={item.status} />
                    {!item.isRead ? <span className="badge badge-warn">UNREAD</span> : null}
                  </div>
                  <strong>{item.title || "Thong bao"}</strong>
                </div>
                {!item.isRead ? (
                  <button
                    className="btn"
                    disabled={loadingId === item._id}
                    onClick={() => handleMarkRead(item._id)}
                  >
                    {loadingId === item._id ? "Dang cap nhat..." : "Danh dau da doc"}
                  </button>
                ) : null}
              </div>

              <div>{item.message || "-"}</div>
              <div className="list-rows muted">
                <div><strong>Tao luc:</strong> {item.createdAtText || "-"}</div>
                <div><strong>Hen gui:</strong> {item.scheduledForText || "-"}</div>
                <div><strong>Kenh:</strong> {summarizeChannels(item.deliveries)}</div>
                <div><strong>Da doc:</strong> {item.readAtText || (item.isRead ? "Da doc" : "Chua doc")}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
