import React, { useState } from "react";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function normalizeMessageText(message) {
  return String(message || "").replace(/\s+/g, " ").trim();
}

function buildNotificationLines(message) {
  const normalizedMessage = normalizeMessageText(message);
  if (!normalizedMessage) return [];

  const sentenceBlocks = normalizedMessage
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-ỴĐ])/u)
    .map((part) => part.trim())
    .filter(Boolean);

  return sentenceBlocks.flatMap((block) => {
    const pipeParts = block
      .split(/\s*\|\s*/u)
      .map((part) => part.trim())
      .filter(Boolean);

    if (pipeParts.length <= 1) {
      return [{ tone: "line", text: block }];
    }

    const [firstPart, ...remainingParts] = pipeParts;
    const detailGroupMatch = firstPart.match(/^([^:]+:)\s*(.+)$/u);

    if (detailGroupMatch) {
      const [, sectionLabel, firstItem] = detailGroupMatch;
      return [
        { tone: "section", text: sectionLabel },
        { tone: "item", text: firstItem },
        ...remainingParts.map((part) => ({ tone: "item", text: part })),
      ];
    }

    return pipeParts.map((part, index) => ({
      tone: index === 0 ? "line" : "item",
      text: part,
    }));
  });
}

function summarizeMessage(message) {
  const previewLine =
    buildNotificationLines(message).find((line) => line.tone !== "section")?.text || normalizeMessageText(message);
  const text = String(previewLine || "").trim();
  if (!text) return "-";
  return text.length > 120 ? `${text.slice(0, 117)}...` : text;
}

function getNotificationTypeLabel(value) {
  const labels = {
    PRESCRIPTION_READY: "Đơn thuốc đã cấp",
    PRESCRIPTION_NOT_PURCHASED: "Không nhận thuốc",
    PRESCRIPTION_VOIDED: "Đơn thuốc vô hiệu",
    LAB_RESULT_READY: "Kết quả xét nghiệm",
    APPOINTMENT_REMINDER: "Nhắc lịch khám",
    APPOINTMENT_BOOKED: "Đặt lịch thành công",
    APPOINTMENT_CHANGED: "Đổi lịch khám",
    APPOINTMENT_CANCELLED: "Hủy lịch khám",
    PAYMENT_COLLECTED: "Thanh toán thành công",
  };
  return labels[String(value || "").toUpperCase()] || value || "Thông báo";
}

export default function NotificationsPage({ items, onMarkRead, onMarkAllRead }) {
  const [loadingId, setLoadingId] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  async function handleOpenNotification(id, isRead) {
    if (isRead || !onMarkRead || loadingId === id) return;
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

  async function handleMarkAll() {
    if (!onMarkAllRead) return;
    setMarkingAll(true);
    setError("");
    try {
      await onMarkAllRead();
    } catch (err) {
      setError(err.message || "Không thể đánh dấu tất cả đã đọc");
    } finally {
      setMarkingAll(false);
    }
  }

  const unreadCount = (items || []).filter((item) => !item.isRead).length;

  return (
    <Card
      title="Thông báo"
      actions={
        items?.length ? (
          <button className="btn" type="button" disabled={markingAll || unreadCount === 0} onClick={handleMarkAll}>
            {markingAll ? "Đang cập nhật..." : "Đánh dấu tất cả đã đọc"}
          </button>
        ) : null
      }
    >
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chưa có thông báo nào.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => {
            const detailLines = buildNotificationLines(item.message);

            return (
              <CollapsibleRecord
                key={item._id}
                title={item.title || "Thông báo"}
                subtitle={summarizeMessage(item.message)}
                meta={
                  <span className="muted">
                    {item.createdAtText || "-"}
                    {loadingId === item._id ? " • đang cập nhật" : ""}
                  </span>
                }
                badges={
                  <>
                    <span className="badge">{getNotificationTypeLabel(item.type)}</span>
                    <StatusBadge value={item.status} />
                    {!item.isRead ? <span className="badge badge-warn">Mới</span> : null}
                  </>
                }
                hideSubtitleWhenOpen
                onOpen={() => handleOpenNotification(item._id, item.isRead)}
              >
                {detailLines.length ? (
                  <div className="notification-detail-lines">
                    {detailLines.map((line, index) =>
                      line.tone === "section" ? (
                        <div className="notification-detail-section" key={`${item._id}-section-${index}`}>
                          {line.text}
                        </div>
                      ) : (
                        <div
                          className={`notification-detail-line${line.tone === "item" ? " is-item" : ""}`}
                          key={`${item._id}-line-${index}`}
                        >
                          {line.text}
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div>-</div>
                )}

                <div className="list-rows muted">
                  <div><strong>Tạo lúc:</strong> {item.createdAtText || "-"}</div>
                  <div><strong>Đã đọc:</strong> {item.readAtText || (item.isRead ? "Đã đọc" : "Chưa đọc")}</div>
                </div>
              </CollapsibleRecord>
            );
          })}
        </div>
      )}
    </Card>
  );
}
