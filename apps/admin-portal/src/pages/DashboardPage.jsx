import React from "react";
import Card from "../components/Card.jsx";

export default function DashboardPage({ stats, settings }) {
  const totals = stats?.totals || {};
  const itemsByRole = stats?.itemsByRole || {};
  const recentAppointments = stats?.recentAppointments || [];

  return (
    <div className="stack-lg">
      <Card title={settings?.name || "Bệnh viện Demo"} subtitle="Trang tổng quan quản trị trung tâm của HIPS">
        <div className="grid stats-grid six-grid">
          <div className="stat-box"><div className="stat-label">Users</div><div className="stat-value">{totals.users || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Khoa/phòng</div><div className="stat-value">{totals.departments || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Bác sĩ</div><div className="stat-value">{totals.doctors || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Lịch khám</div><div className="stat-value">{totals.schedules || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Lượt đặt khám</div><div className="stat-value">{totals.appointments || 0}</div></div>
          <div className="stat-box"><div className="stat-label">Thanh toán đã trả</div><div className="stat-value">{totals.paidPayments || 0}</div></div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Phân bổ vai trò user">
          <div className="list-rows">
            <div><strong>ADMIN:</strong> {itemsByRole.ADMIN || 0}</div>
            <div><strong>STAFF:</strong> {itemsByRole.STAFF || 0}</div>
            <div><strong>PATIENT:</strong> {itemsByRole.PATIENT || 0}</div>
            <div><strong>GOV:</strong> {itemsByRole.GOV || 0}</div>
          </div>
        </Card>

        <Card title="Thông tin bệnh viện">
          <div className="list-rows">
            <div><strong>Mã đơn vị:</strong> {settings?.code || "-"}</div>
            <div><strong>Tên:</strong> {settings?.name || "-"}</div>
            <div><strong>Địa chỉ:</strong> {settings?.address || "-"}</div>
            <div><strong>Điện thoại:</strong> {settings?.phone || "-"}</div>
          </div>
        </Card>
      </div>

      <Card title="5 lịch hẹn gần nhất" subtitle="Lấy từ collection appointments để admin nhìn nhanh toàn hệ thống">
        {recentAppointments.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Bệnh nhân</th><th>Khoa</th><th>Trạng thái</th><th>Lý do</th></tr></thead>
              <tbody>
                {recentAppointments.map((item) => (
                  <tr key={item._id}>
                    <td>{item.patientId?.fullName || "-"}</td>
                    <td>{item.departmentId?.name || "-"}</td>
                    <td>{item.status || "-"}</td>
                    <td>{item.reason || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="muted">Chưa có dữ liệu lịch hẹn.</div>}
      </Card>
    </div>
  );
}
