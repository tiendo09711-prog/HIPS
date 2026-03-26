import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

export default function AppointmentsPage({ items, profile, onUpdateStatus }) {
  const [loadingKey, setLoadingKey] = useState("");
  const [error, setError] = useState("");
  const caps = getStaffCapabilities(profile);

  async function changeStatus(id, status) {
    setLoadingKey(`${id}:${status}`);
    setError("");
    try {
      await onUpdateStatus(id, status);
    } catch (err) {
      setError(err.message || "Cập nhật trạng thái thất bại");
    } finally {
      setLoadingKey("");
    }
  }

  return (
    <Card
      title={caps.isDoctor ? "Khám và theo dõi bệnh nhân" : "Tiếp nhận bệnh nhân"}
      subtitle={caps.isDoctor ? "Bác sĩ xem ca đã phân công, theo dõi trạng thái và hoàn tất khám" : "Điều dưỡng tiếp nhận, check-in và điều phối bệnh nhân trước khi bác sĩ khám"}
    >
      {error ? <div className="error-box">{error}</div> : null}
      {!items?.length ? (
        <div className="muted">Chưa có lịch hẹn nào.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Bệnh nhân</th>
                <th>Ngày</th>
                <th>Khung giờ</th>
                <th>Khoa</th>
                <th>Trạng thái</th>
                <th>Lý do</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.patient?.fullName || "-"}</td>
                  <td>{item.dateText}</td>
                  <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                  <td>{item.department?.name || "-"}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>{item.reason || "-"}</td>
                  <td>
                    <div className="row auto-fit compact-actions">
                      <button className="btn" disabled={loadingKey === `${item._id}:CHECKED_IN`} onClick={() => changeStatus(item._id, "CHECKED_IN")}>Check-in</button>
                      {caps.canFinalizeVisit ? (
                        <button className="btn primary" disabled={loadingKey === `${item._id}:DONE`} onClick={() => changeStatus(item._id, "DONE")}>Hoàn tất khám</button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
