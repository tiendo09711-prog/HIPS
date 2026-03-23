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
    <Card title="Thanh toán trực tuyến (mô phỏng)" subtitle="Cho phép thanh toán mock cho các khoản chưa trả">
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chưa có dữ liệu thanh toán.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Số tiền</th>
                <th>Phương thức</th>
                <th>Trạng thái</th>
                <th>Mã giao dịch</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.paidAtText || item.createdAtText || "-"}</td>
                  <td>{currency(item.amount, item.currency || "VND")}</td>
                  <td>{item.method || "-"}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>{item.providerRef || "-"}</td>
                  <td>
                    {item.status === "PAID" ? (
                      <span className="muted">Đã thanh toán</span>
                    ) : (
                      <button className="btn primary" disabled={loadingId === item._id} onClick={() => handlePay(item._id)}>
                        {loadingId === item._id ? "Đang xử lý..." : "Thanh toán"}
                      </button>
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
