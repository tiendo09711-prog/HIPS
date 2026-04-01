import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function getLabTitle(lab) {
  if (lab?.orderName) return lab.orderName;
  if (lab?.testGroup) return lab.testGroup;
  if (typeof lab?.testCatalog === "object" && lab.testCatalog?.name) return lab.testCatalog.name;
  if (typeof lab?.testCatalog === "string" && lab.testCatalog) return lab.testCatalog;
  return "Phieu xet nghiem";
}

export default function LabsPage({ items }) {
  return (
    <Card title="Ket qua xet nghiem" subtitle="Chi hien thi cac phieu da FINAL hoac VERIFIED">
      {!items?.length ? (
        <div className="muted">Chua co ket qua xet nghiem da phat hanh.</div>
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
                  {lab.status === "VERIFIED" ? <span className="badge">Da xac nhan</span> : null}
                  <span className="badge">{lab.verifiedAtText || lab.finalizedAtText || lab.resultAtText || "-"}</span>
                </div>
              </div>

              <div className="list-rows top-gap">
                <div><strong>Chi dinh:</strong> {lab.indication || "-"}</div>
                <div><strong>Tom tat:</strong> {lab.summary || "-"}</div>
                <div><strong>Bat thuong:</strong> {lab.isAbnormal ? "Co" : "Khong"}</div>
              </div>

              <div className="table-wrap top-gap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Ma</th>
                      <th>Ten xet nghiem</th>
                      <th>Ket qua</th>
                      <th>Don vi</th>
                      <th>Khoang tham chieu</th>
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

              <div className="top-gap"><strong>Ghi chu:</strong> {lab.note || "-"}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
