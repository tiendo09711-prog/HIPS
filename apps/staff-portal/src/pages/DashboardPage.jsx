import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function DashboardPage({ data }) {
  const { profile, schedules, appointments } = data;
  const pending = appointments.filter((item) => ["PENDING", "CONFIRMED"].includes(item.status));
  const checkedIn = appointments.filter((item) => item.status === "CHECKED_IN");

  return (
    <div className="stack-lg">
      <Card
        title={`Xin chào, ${profile?.fullName || "nhân viên y tế"}`}
        subtitle="Trang tổng quan dành cho staff sau đăng nhập"
        actions={[
          <Link key="appointments" className="btn primary" to="/appointments">Tiếp nhận bệnh nhân</Link>,
          <Link key="records" className="btn" to="/records">Cập nhật bệnh án</Link>,
        ]}
      >
        <div className="grid stats-grid four-grid">
          <div className="stat-box">
            <div className="stat-label">Lịch làm việc</div>
            <div className="stat-value">{schedules.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lịch hẹn phụ trách</div>
            <div className="stat-value">{appointments.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Chờ tiếp nhận</div>
            <div className="stat-value">{pending.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đang xử lý</div>
            <div className="stat-value">{checkedIn.length}</div>
          </div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thông tin staff">
          <div className="list-rows">
            <div><strong>Họ tên:</strong> {profile?.fullName || "-"}</div>
            <div><strong>Vai trò:</strong> {profile?.staffType || "-"}</div>
            <div><strong>Khoa:</strong> {profile?.department?.name || "-"}</div>
            <div><strong>Chuyên môn:</strong> {(profile?.specialties || []).join(", ") || "-"}</div>
            <div><strong>Số điện thoại:</strong> {profile?.phone || "-"}</div>
          </div>
        </Card>

        <Card title="Ca gần nhất">
          {appointments[0] ? (
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {appointments[0].patient?.fullName || "-"}</div>
              <div><strong>Ngày khám:</strong> {appointments[0].dateText}</div>
              <div><strong>Khung giờ:</strong> {appointments[0].slot?.startTime || "-"} - {appointments[0].slot?.endTime || "-"}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={appointments[0].status} /></div>
              <div><strong>Lý do:</strong> {appointments[0].reason || "-"}</div>
            </div>
          ) : (
            <div className="muted">Chưa có lịch hẹn được phân công.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
