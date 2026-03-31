import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function fulfillmentLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "DISPENSED":
      return "Da linh";
    case "PARTIALLY_DISPENSED":
      return "Linh mot phan";
    case "NOT_DISPENSED":
      return "Chua linh";
    default:
      return value || "-";
  }
}

export default function PrescriptionsPage({ items }) {
  return (
    <Card
      title="Don thuoc"
      subtitle="Theo doi trang thai duyet don, tinh trang linh thuoc va xac nhan huong dan su dung."
    >
      {!items?.length ? (
        <div className="muted">Chua co don thuoc.</div>
      ) : (
        <div className="stack-md">
          {items.map((prescription) => (
            <div className="record-box" key={prescription._id}>
              <div className="row between">
                <strong>Don thuoc</strong>
                <div className="row auto-fit">
                  <StatusBadge value={prescription.status} />
                  <StatusBadge value={prescription.dispensingStatus} />
                  <span className="badge">{prescription.createdAtText || "-"}</span>
                </div>
              </div>

              <div className="grid two-grid">
                <div>
                  <strong>Tinh trang linh:</strong> {fulfillmentLabel(prescription.dispensingStatus)}
                </div>
                <div>
                  <strong>Huong dan dung thuoc:</strong>{" "}
                  {prescription.instructionConfirmed
                    ? `Da xac nhan ${prescription.instructionConfirmedAtText || ""}`.trim()
                    : "Chua co xac nhan"}
                </div>
                <div>
                  <strong>Duyet don:</strong> {prescription.reviewedAtText || "Chua duyet"}
                </div>
                <div>
                  <strong>Cap phat:</strong> {prescription.dispensedAtText || "Chua cap phat"}
                </div>
              </div>

              {prescription.instructionNote ? (
                <div className="muted">Noi dung huong dan: {prescription.instructionNote}</div>
              ) : null}

              <div className="table-wrap top-gap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Ten thuoc</th>
                      <th>Lieu</th>
                      <th>Tan suat</th>
                      <th>So ngay</th>
                      <th>SL ke</th>
                      <th>SL da linh</th>
                      <th>Ghi chu</th>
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
