import React from "react";
import Card from "../components/Card.jsx";

export default function RecordsPage({ items }) {
  return (
    <Card title="Bệnh án điện tử" subtitle="Read-only đúng theo kế hoạch HIPS">
      {!items?.length ? (
        <div className="muted">Chưa có bệnh án.</div>
      ) : (
        <div className="stack-md">
          {items.map((item) => (
            <div className="record-box" key={item._id}>
              <div className="row between">
                <strong>{item.diagnosis?.name || "Chưa có chẩn đoán"}</strong>
                <span className="badge">{item.updatedAtText || "-"}</span>
              </div>
              <div><strong>Mã hồ sơ:</strong> {item.medicalRecordCode || "-"}</div>
              <div><strong>Mã ICD:</strong> {item.diagnosis?.code || "-"}</div>
              <div><strong>Lý do khám:</strong> {item.chiefComplaint || "-"}</div>
              <div><strong>Ghi chú lâm sàng:</strong> {item.clinicalNotes || "-"}</div>
              <div className="grid vitals-grid">
                <div>HA: {item.vitalSigns?.bp || "-"}</div>
                <div>Mạch: {item.vitalSigns?.pulse ?? "-"}</div>
                <div>Nhiệt độ: {item.vitalSigns?.temp ?? "-"}</div>
                <div>SpO2: {item.vitalSigns?.spo2 ?? "-"}</div>
                <div>Cân nặng: {item.vitalSigns?.weight ?? "-"}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
