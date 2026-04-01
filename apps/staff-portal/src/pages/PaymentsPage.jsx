import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

export default function PaymentsPage({ items, profile, onCollect }) {
  const [loadingId, setLoadingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const caps = getStaffCapabilities(profile);

  async function handleCollect(item) {
    if (!onCollect) return;
    setLoadingId(item._id);
    setError("");
    setMessage("");
    try {
      await onCollect({
        id: item._id,
        amount: item.nextAction?.amount || item.amountOutstanding || 0,
        stage: item.nextAction?.type === "PAY_DEPOSIT" ? "DEPOSIT" : "FINAL",
        method: "CASH",
      });
      setMessage(`Đã ghi nhận thanh toán cho hóa đơn ${item.invoiceNumber || item._id}.`);
    } catch (err) {
      setError(err.message || "Thu tiền thất bại");
    } finally {
      setLoadingId("");
    }
  }

  if (!caps.canManagePayments) {
    return (
      <Card title="Thu ngân">
        <div className="error-box">Tài khoản hiện tại không có quyền xử lý thanh toán.</div>
      </Card>
    );
  }

  return (
    <Card title="Công việc thu ngân" subtitle="Thu ngân xem công nợ, thu tiền đặt cọc và thu tiền phần còn lại">
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chưa có hóa đơn nào cần xử lý.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Hóa đơn</th>
                <th>Bệnh nhân</th>
                <th>Lịch hẹn</th>
                <th>Trạng thái</th>
                <th>Cần thu</th>
                <th>Đã thu</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>
                    <div>{item.invoiceNumber || item._id}</div>
                    <div className="muted">{item.updatedAtText || "-"}</div>
                  </td>
                  <td>
                    <div>{item.patient?.fullName || "-"}</div>
                    <div className="muted">{item.patient?.phone || "-"}</div>
                  </td>
                  <td>
                    <div>{item.appointment?.scheduleId?.date || "-"}</div>
                    <div className="muted">{item.appointment?.slot?.startTime || "-"} - {item.appointment?.slot?.endTime || "-"}</div>
                  </td>
                  <td>
                    <StatusBadge value={item.status} />
                    <div className="muted">{item.settlementStatus || "-"}</div>
                  </td>
                  <td>{item.nextAction?.amount || item.amountOutstanding || 0}</td>
                  <td>{item.amountPaid || 0}</td>
                  <td>
                    {item.nextAction ? (
                      <button
                        className="btn primary"
                        disabled={loadingId === item._id}
                        onClick={() => handleCollect(item)}
                      >
                        {loadingId === item._id ? "Đang thu..." : "Thu tiền"}
                      </button>
                    ) : (
                      <span className="muted">Đã tất toán</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
