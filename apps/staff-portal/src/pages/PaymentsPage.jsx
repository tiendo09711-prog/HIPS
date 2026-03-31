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
      setMessage(`Da ghi nhan thanh toan cho hoa don ${item.invoiceNumber || item._id}.`);
    } catch (err) {
      setError(err.message || "Thu tien that bai");
    } finally {
      setLoadingId("");
    }
  }

  if (!caps.canManagePayments) {
    return (
      <Card title="Thu ngan">
        <div className="error-box">Tai khoan hien tai khong co quyen xu ly thanh toan.</div>
      </Card>
    );
  }

  return (
    <Card title="Cong viec thu ngan" subtitle="Thu ngan xem cong no, thu tien dat coc va thu tien phan con lai">
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chua co hoa don nao can xu ly.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Hoa don</th>
                <th>Benh nhan</th>
                <th>Lich hen</th>
                <th>Trang thai</th>
                <th>Can thu</th>
                <th>Da thu</th>
                <th>Thao tac</th>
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
                        {loadingId === item._id ? "Dang thu..." : "Thu tien"}
                      </button>
                    ) : (
                      <span className="muted">Da tat toan</span>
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
