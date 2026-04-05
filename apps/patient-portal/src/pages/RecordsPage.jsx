import React from "react";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";

export default function RecordsPage({ items }) {
  return (
    <Card title="Bệnh án điện tử" subtitle="Thông tin bệnh án được lưu để bạn tiện tra cứu khi cần">
      {!items?.length ? (
        <div className="muted">Chưa có bệnh án.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => (
            <CollapsibleRecord
              key={item._id}
              title={item.diagnosis?.name || "Chưa có chẩn đoán"}
              subtitle={`Mã hồ sơ: ${item.medicalRecordCode || "-"}`}
              meta={<span className="muted">Cập nhật: {item.updatedAtText || "-"}</span>}
              badges={<span className="badge">{item.diagnosis?.code || "ICD chưa cập nhật"}</span>}
            >
              <div className="list-rows">
                <div><strong>Mã hồ sơ:</strong> {item.medicalRecordCode || "-"}</div>
                <div><strong>Mã ICD:</strong> {item.diagnosis?.code || "-"}</div>
                <div><strong>Lý do khám:</strong> {item.chiefComplaint || "-"}</div>
                <div><strong>Ghi chú lâm sàng:</strong> {item.clinicalNotes || "-"}</div>
              </div>
              <div className="grid vitals-grid top-gap">
                <div>HA: {item.vitalSigns?.bp || "-"}</div>
                <div>Mạch: {item.vitalSigns?.pulse ?? "-"}</div>
                <div>Nhiệt độ: {item.vitalSigns?.temp ?? "-"}</div>
                <div>SpO2: {item.vitalSigns?.spo2 ?? "-"}</div>
                <div>Cân nặng: {item.vitalSigns?.weight ?? "-"}</div>
              </div>
            </CollapsibleRecord>
          ))}
        </div>
      )}
    </Card>
  );
}
