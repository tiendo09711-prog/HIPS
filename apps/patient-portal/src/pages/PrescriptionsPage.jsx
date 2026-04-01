import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function fulfillmentLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "DISPENSED":
      return "Đã lĩnh";
    case "PARTIALLY_DISPENSED":
      return "Lĩnh một phần";
    case "NOT_DISPENSED":
      return "Chưa lĩnh";
    default:
      return value || "-";
  }
}

export default function PrescriptionsPage({ items }) {
  return (
    <Card
      title="Đơn thuốc"
      subtitle="Theo dõi trạng thái duyệt đơn, tình trạng lĩnh thuốc và xác nhận hướng dẫn sử dụng."
    >
      {!items?.length ? (
        <div className="muted">Chưa có đơn thuốc.</div>
      ) : (
        <div className="stack-md">
          {items.map((prescription) => (
            <div className="record-box" key={prescription._id}>
              <div className="row between">
                <strong>Đơn thuốc</strong>
                <div className="row auto-fit">
                  <StatusBadge value={prescription.status} />
                  <StatusBadge value={prescription.dispensingStatus} />
                  <span className="badge">{prescription.createdAtText || "-"}</span>
                </div>
              </div>

              <div className="grid two-grid">
                <div>
                  <strong>Tình trạng lĩnh:</strong> {fulfillmentLabel(prescription.dispensingStatus)}
                </div>
                <div>
                  <strong>Hướng dẫn dùng thuốc:</strong>{" "}
                  {prescription.instructionConfirmed
                    ? `Đã xác nhận ${prescription.instructionConfirmedAtText || ""}`.trim()
                    : "Chưa có xác nhận"}
                </div>
                <div>
                  <strong>Duyệt đơn:</strong> {prescription.reviewedAtText || "Chưa duyệt"}
                </div>
                <div>
                  <strong>Cấp phát:</strong> {prescription.dispensedAtText || "Chưa cấp phát"}
                </div>
              </div>

              {prescription.instructionNote ? (
                <div className="muted">Nội dung hướng dẫn: {prescription.instructionNote}</div>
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
                      <th>SL đã lĩnh</th>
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
                        <td>{item.note || item.dispenseNote || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
