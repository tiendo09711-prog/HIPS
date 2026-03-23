import React from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function AppointmentsPage({ items }) {
  return (
    <Card title="Lịch sử khám bệnh" subtitle="Danh sách lịch hẹn và lần khám của chính bệnh nhân">
      {!items?.length ? (
        <div className="muted">Chưa có lịch sử khám.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Khoa/Phòng</th>
                <th>Bác sĩ</th>
                <th>Khung giờ</th>
                <th>Trạng thái</th>
                <th>Lý do</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.dateText || item.createdAtText || "-"}</td>
                  <td>{item.department?.name || "-"}</td>
                  <td>{item.staff?.fullName || "Chưa chỉ định"}</td>
                  <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>{item.reason || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
