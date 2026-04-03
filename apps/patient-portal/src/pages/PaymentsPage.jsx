import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

function stageLabel(stage) {
  const normalized = String(stage || "").toUpperCase();
  if (normalized === "DEPOSIT") return "Đặt cọc";
  if (normalized === "FINAL") return "Thu ngân thu";
  if (normalized === "REFUND") return "Hoàn tiền";
  return stage || "-";
}

export default function PaymentsPage({ items }) {
  return (
    <Card
      title="Hóa đơn và lịch sử thanh toán"
      subtitle="Trang này chỉ để xem invoice, đặt cọc, các lần thu tiền và refund. Bệnh nhân không tự thanh toán phần còn lại tại đây."
    >
      {!items?.length ? (
        <div className="muted">Chưa có dữ liệu thanh toán.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => (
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

              <div className="invoice-summary-grid top-gap">
                <div className="stat-box">
                  <div className="stat-label">Tổng chi phí</div>
                  <div className="stat-value">{currency(item.chargeSummary?.totalAmount, item.currency || "VND")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Đặt cọc đã trả</div>
                  <div className="stat-value">{currency(item.paymentSummary?.depositPaid, item.currency || "VND")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Thu ngân đã thu</div>
                  <div className="stat-value">{currency(item.paymentSummary?.finalPaid, item.currency || "VND")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Còn lại</div>
                  <div className="stat-value">{currency(item.paymentSummary?.amountOutstanding, item.currency || "VND")}</div>
                </div>
              </div>

              <div className="top-gap">
                <strong>Chi phí chi tiết</strong>
                {!item.billingItems?.length ? (
                  <div className="muted top-gap">Chưa có mục thanh toán.</div>
                ) : (
                  <div className="invoice-item-list top-gap">
                    {item.billingItems.map((charge, index) => (
                      <div className="invoice-item-row" key={`${charge.sourceKey || charge.sourceId || charge.title}-${index}`}>
                        <div>
                          <strong>{charge.title || "Chi phí"}</strong>
                          <div className="muted">{charge.description || charge.itemType || "-"}</div>
                        </div>
                        <div className="invoice-item-amount">{currency(charge.amount, item.currency || "VND")}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="top-gap">
                <strong>Lịch sử giao dịch</strong>
                {!item.transactions?.length ? (
                  <div className="muted top-gap">Chưa có giao dịch nào.</div>
                ) : (
                  <div className="stack-sm top-gap">
                    {item.transactions.map((transaction, index) => (
                      <div className="record-box" key={`${item._id}-txn-${index}`}>
                        <div className="row between">
                          <div>
                            <strong>{transaction.kind === "REFUND" ? "Refund" : stageLabel(transaction.stage)}</strong>
                            <div className="muted">{transaction.note || transaction.method || "-"}</div>
                          </div>
                          <div className="row auto-fit">
                            <StatusBadge value={transaction.status} />
                            <span className="badge">{currency(transaction.amount, item.currency || "VND")}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="muted top-gap">
                Nếu lần khám đã hoàn tất nhưng vẫn còn số dư, thu ngân sẽ thu trên staff portal và cập nhật vào lịch sử khám của bạn.
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
