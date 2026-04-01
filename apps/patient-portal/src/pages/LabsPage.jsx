import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function getLabTitle(lab) {
  if (lab?.orderName) return lab.orderName;
  if (lab?.testGroup) return lab.testGroup;
  if (typeof lab?.testCatalog === "object" && lab.testCatalog?.name) return lab.testCatalog.name;
  if (typeof lab?.testCatalog === "string" && lab.testCatalog) return lab.testCatalog;
  return "Phiếu xét nghiệm";
}

export default function LabsPage({ items }) {
  return (
    <Card title="Kết quả xét nghiệm" subtitle="Chỉ hiển thị các phiếu đã FINAL hoặc VERIFIED">
      {!items?.length ? (
        <div className="muted">Chưa có kết quả xét nghiệm đã phát hành.</div>
      ) : (
        <div className="stack-md">
          {items.map((lab) => (
            <div className="record-box" key={lab._id}>
              <div className="row between">
                <div>
                  <strong>{getLabTitle(lab)}</strong>
                  <div className="muted top-gap">{lab.testGroup || "-"}</div>
                </div>
                <div className="row auto-fit">
                  <StatusBadge value={lab.status} />
                  {lab.status === "VERIFIED" ? <span className="badge">Đã xác nhận</span> : null}
                  <span className="badge">{lab.verifiedAtText || lab.finalizedAtText || lab.resultAtText || "-"}</span>
                </div>
              </div>

              <div className="list-rows top-gap">
                <div><strong>Chỉ định:</strong> {lab.indication || "-"}</div>
                <div><strong>Tóm tắt:</strong> {lab.summary || "-"}</div>
                <div><strong>Bất thường:</strong> {lab.isAbnormal ? "Có" : "Không"}</div>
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
                      <th>Flag</th>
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
