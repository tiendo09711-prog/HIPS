import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function LabsPage({ items }) {
  return (
    <Card title="Kết quả xét nghiệm" subtitle="Xem theo từng phiếu xét nghiệm">
      {!items?.length ? (
        <div className="muted">Chưa có kết quả xét nghiệm.</div>
      ) : (
        <div className="stack-md">
          {items.map((lab) => (
            <div className="record-box" key={lab._id}>
              <div className="row between">
                <strong>Phiếu xét nghiệm</strong>
                <div className="row auto-fit">
                  <StatusBadge value={lab.status} />
                  <span className="badge">{lab.resultAtText || "-"}</span>
                </div>
              </div>
              <div className="table-wrap top-gap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tên xét nghiệm</th>
                      <th>Kết quả</th>
                      <th>Đơn vị</th>
                      <th>Khoảng tham chiếu</th>
                      <th>Cờ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(lab.items || []).map((item, index) => (
                      <tr key={`${lab._id}-${index}`}>
                        <td>{item.testCode || "-"}</td>
                        <td>{item.testName || "-"}</td>
                        <td>{item.value ?? "-"}</td>
                        <td>{item.unit || "-"}</td>
                        <td>{item.refRange || "-"}</td>
                        <td>{item.flag || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="top-gap"><strong>Ghi chú:</strong> {lab.note || "-"}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
