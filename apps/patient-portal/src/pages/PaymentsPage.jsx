import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

function renderItemSummary(items = [], code = "VND") {
  if (!items.length) return <span className="muted">Chưa có mục thanh toán.</span>;

  return (
    <div className="invoice-item-list">
      {items.map((item, index) => (
        <div className="invoice-item-row" key={`${item.sourceKey || item.sourceId || item.title}-${index}`}>
          <div>
            <strong>{item.title || "Chi phí"}</strong>
            <div className="muted">{item.description || item.itemType || "-"}</div>
          </div>
          <div className="invoice-item-amount">{currency(item.amount, code)}</div>
        </div>
      ))}
    </div>
  );
}

export default function PaymentsPage({ items, onPay }) {
  const [loadingId, setLoadingId] = useState("");
  const [error, setError] = useState("");

  async function handlePay(id) {
    setLoadingId(id);
    setError("");
    try {
      await onPay(id);
    } catch (err) {
      setError(err.message || "Thanh toán thất bại");
    } finally {
      setLoadingId("");
    }
  }

  return (
    <Card
      title="Thanh toán và hóa đơn"
      subtitle="Invoice gồm billing items, đặt cọc, số đã thu, số cần thu thêm và refund khi hủy lịch"
    >
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chưa có dữ liệu thanh toán.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => {
            const dueNow = Number(item.depositDue || 0) > 0 ? Number(item.depositDue || 0) : Number(item.balanceDue || 0);
            const actionLabel = Number(item.depositDue || 0) > 0 ? "Thanh toán đặt cọc" : "Thanh toán phần còn lại";

            return (
              <div className="record-box" key={item._id}>
                <div className="row between">
                  <div>
                    <strong>{item.invoiceNumber || item._id}</strong>
                    <div className="muted">
                      Cập nhật: {item.updatedAtText || item.lastPaymentAtText || item.createdAtText || "-"}
                    </div>
                  </div>
                  <div className="row auto-fit">
                    <StatusBadge value={item.status} />
                    <StatusBadge value={item.settlementStatus} />
                  </div>
                </div>

                <div className="invoice-summary-grid">
                  <div className="stat-box">
                    <div className="stat-label">Tổng chi phí</div>
                    <div className="stat-value">{currency(item.totalAmount, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Đặt cọc đến hạn</div>
                    <div className="stat-value">{currency(item.depositDue, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Đã thu</div>
                    <div className="stat-value">{currency(item.amountPaid, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Đã hoàn</div>
                    <div className="stat-value">{currency(item.amountRefunded, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Còn phải thu</div>
                    <div className="stat-value">{currency(item.amountOutstanding, item.currency || "VND")}</div>
                  </div>
                </div>

                <div>
                  <strong>Billing items</strong>
                  {renderItemSummary(item.billingItems, item.currency || "VND")}
                </div>

                <div className="row between">
                  <div className="muted">
                    Giao dịch gần nhất: {item.lastPaymentAtText || item.refundedAtText || "-"}
                  </div>
                  {dueNow > 0 ? (
                    <button
                      className="btn primary"
                      disabled={loadingId === item._id}
                      onClick={() => handlePay(item._id)}
                    >
                      {loadingId === item._id ? "Đang xử lý..." : `${actionLabel} (${currency(dueNow, item.currency || "VND")})`}
                    </button>
                  ) : (
                    <span className="muted">Không còn khoản đến hạn</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
