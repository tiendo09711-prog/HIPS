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
      setError(err.message || "Không thể cập nhật trạng thái thông báo");
    } finally {
      setLoadingId("");
    }
  }

  return (
    <Card title="Thông báo tự động" subtitle="Xác nhận đặt lịch, reminder, kết quả xét nghiệm và đơn thuốc sẵn sàng">
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chưa có thông báo nào.</div>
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
                  <strong>{item.title || "Thông báo"}</strong>
                </div>
                {!item.isRead ? (
                  <button
                    className="btn"
                    disabled={loadingId === item._id}
                    onClick={() => handleMarkRead(item._id)}
                  >
                    {loadingId === item._id ? "Đang cập nhật..." : "Đánh dấu đã đọc"}
                  </button>
                ) : null}
              </div>

              <div>{item.message || "-"}</div>
              <div className="list-rows muted">
                <div><strong>Tạo lúc:</strong> {item.createdAtText || "-"}</div>
                <div><strong>Hẹn gửi:</strong> {item.scheduledForText || "-"}</div>
                <div><strong>Kênh:</strong> {summarizeChannels(item.deliveries)}</div>
                <div><strong>Đã đọc:</strong> {item.readAtText || (item.isRead ? "Đã đọc" : "Chưa đọc")}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
