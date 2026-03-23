import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function PrescriptionsPage({ items }) {
  return (
    <Card title="Đơn thuốc" subtitle="Danh sách đơn thuốc bệnh nhân đã được cấp">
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
                  <span className="badge">{prescription.createdAtText || "-"}</span>
                </div>
              </div>
              <div className="table-wrap top-gap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tên thuốc</th>
                      <th>Liều</th>
                      <th>Tần suất</th>
                      <th>Số ngày</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(prescription.medications || []).map((item, index) => (
                      <tr key={`${prescription._id}-${index}`}>
                        <td>{item.drugName || "-"}</td>
                        <td>{item.dose ?? "-"} {item.unit || ""}</td>
                        <td>{item.frequency || "-"}</td>
                        <td>{item.days ?? "-"}</td>
                        <td>{item.note || "-"}</td>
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
