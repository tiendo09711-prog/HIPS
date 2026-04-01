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
  if (!items.length) return <span className="muted">Chua co billing item.</span>;

  return (
    <div className="invoice-item-list">
      {items.map((item, index) => (
        <div className="invoice-item-row" key={`${item.sourceKey || item.sourceId || item.title}-${index}`}>
          <div>
            <strong>{item.title || "Chi phi"}</strong>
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
      setError(err.message || "Thanh toan that bai");
    } finally {
      setLoadingId("");
    }
  }

  return (
    <Card
      title="Thanh toan va hoa don"
      subtitle="Invoice gom billing items, dat coc, so da thu, so can thu them va refund khi huy lich"
    >
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chua co du lieu thanh toan.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => {
            const dueNow = Number(item.depositDue || 0) > 0 ? Number(item.depositDue || 0) : Number(item.balanceDue || 0);
            const actionLabel = Number(item.depositDue || 0) > 0 ? "Thanh toan dat coc" : "Thanh toan phan con lai";

            return (
              <div className="record-box" key={item._id}>
                <div className="row between">
                  <div>
                    <strong>{item.invoiceNumber || item._id}</strong>
                    <div className="muted">
                      Cap nhat: {item.updatedAtText || item.lastPaymentAtText || item.createdAtText || "-"}
                    </div>
                  </div>
                  <div className="row auto-fit">
                    <StatusBadge value={item.status} />
                    <StatusBadge value={item.settlementStatus} />
                  </div>
                </div>

                <div className="invoice-summary-grid">
                  <div className="stat-box">
                    <div className="stat-label">Tong chi phi</div>
                    <div className="stat-value">{currency(item.totalAmount, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Dat coc den han</div>
                    <div className="stat-value">{currency(item.depositDue, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Da thu</div>
                    <div className="stat-value">{currency(item.amountPaid, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Da hoan</div>
                    <div className="stat-value">{currency(item.amountRefunded, item.currency || "VND")}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">Con phai thu</div>
                    <div className="stat-value">{currency(item.amountOutstanding, item.currency || "VND")}</div>
                  </div>
                </div>

                <div>
                  <strong>Billing items</strong>
                  {renderItemSummary(item.billingItems, item.currency || "VND")}
                </div>

                <div className="row between">
                  <div className="muted">
                    Giao dich gan nhat: {item.lastPaymentAtText || item.refundedAtText || "-"}
                  </div>
                  {dueNow > 0 ? (
                    <button
                      className="btn primary"
                      disabled={loadingId === item._id}
                      onClick={() => handlePay(item._id)}
                    >
                      {loadingId === item._id ? "Dang xu ly..." : `${actionLabel} (${currency(dueNow, item.currency || "VND")})`}
                    </button>
                  ) : (
                    <span className="muted">Khong con khoan den han</span>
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
