import React from "react";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function fulfillmentLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "PENDING_PHARMACY":
      return "Đang chờ nhà thuốc";
    case "PHARMACY_REVIEWING":
      return "Nhà thuốc đang rà soát";
    case "READY_TO_DISPENSE":
      return "Đã báo giá, chờ cấp phát";
    case "PARTIALLY_DISPENSED":
      return "Đã nhận một phần";
    case "DISPENSED":
      return "Đã nhận thuốc";
    case "NOT_PURCHASED":
      return "Không nhận thuốc";
    case "VOIDED_BY_PHARMACY":
      return "Nhà thuốc vô hiệu đơn";
    case "NOT_DISPENSED":
      return "Chưa lĩnh";
    default:
      return value || "-";
  }
}

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

export default function PrescriptionsPage({ items }) {
  return (
    <Card title="Đơn thuốc">
      {!items?.length ? (
        <div className="muted">Chưa có đơn thuốc.</div>
      ) : (
        <div className="stack-md">
          {items.map((prescription) => (
            <CollapsibleRecord
              key={prescription._id}
              title="Đơn thuốc"
              subtitle={prescription.createdAtText || "-"}
              meta={
                <span className="muted">
                  {prescription.instructionConfirmed
                    ? `Đã xác nhận hướng dẫn ${prescription.instructionConfirmedAtText || ""}`.trim()
                    : "Chưa xác nhận hướng dẫn"}
                </span>
              }
              badges={
                <>
                  <StatusBadge value={prescription.status} />
                  <StatusBadge value={prescription.pharmacyFulfillmentStatus || prescription.dispensingStatus} />
                </>
              }
            >
              <div className="grid two-grid">
                <div>
                  <strong>Tình trạng nhà thuốc:</strong> {fulfillmentLabel(prescription.pharmacyFulfillmentStatus || prescription.dispensingStatus)}
                </div>
                <div>
                  <strong>Duyệt đơn:</strong> {prescription.reviewedAtText || "Chưa duyệt"}
                </div>
                <div>
                  <strong>Cấp phát:</strong> {prescription.dispensedAtText || "Chưa cấp phát"}
                </div>
                <div>
                  <strong>Hướng dẫn:</strong> {prescription.instructionNote || "Chưa có ghi chú"}
                </div>
              </div>

              {prescription.notPurchasedReason ? (
                <div className="warning-box top-gap">
                  <strong>Lý do không mua:</strong> {prescription.notPurchasedReason}
                </div>
              ) : null}

              {prescription.voidedByPharmacyReason ? (
                <div className="error-box top-gap">
                  <strong>Lý do vô hiệu:</strong> {prescription.voidedByPharmacyReason}
                </div>
              ) : null}

              <div className="table-wrap top-gap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tên thuốc</th>
                      <th>Liều</th>
                      <th>Tần suất</th>
                      <th>Số ngày</th>
                      <th>SL kê</th>
                      <th>SL đã nhận</th>
                      <th>Giá cấp</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(prescription.medications || []).map((item, index) => (
                      <tr key={`${prescription._id}-${index}`}>
                        <td>{item.drugName || "-"}</td>
                        <td>
                          {item.dose ?? "-"} {item.unit || ""}
                        </td>
                        <td>{item.frequency || "-"}</td>
                        <td>{item.days ?? "-"}</td>
                        <td>{item.quantity ?? "-"}</td>
                        <td>{item.dispensedQty ?? 0}</td>
                        <td>{item.dispensedUnitPriceSnapshot != null ? currency(item.dispensedUnitPriceSnapshot) : "-"}</td>
                        <td>{item.note || item.dispenseNote || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CollapsibleRecord>
          ))}
        </div>
      )}
    </Card>
  );
}
