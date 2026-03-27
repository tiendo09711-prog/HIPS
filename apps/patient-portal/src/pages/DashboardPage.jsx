import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function appointmentTimeValue(item) {
  if (!item?.dateRaw) return 0;
  const [year, month, day] = String(item.dateRaw).split("-").map(Number);
  if (!year || !month || !day) return 0;
  return new Date(year, month - 1, day).getTime();
}

export default function DashboardPage({ data }) {
  const { profile, appointments, records, labs, prescriptions, payments } = data;
  const unpaid = (payments || []).filter((item) => item.status !== "PAID");

  const upcomingAppointments = useMemo(
    () =>
      [...(appointments || [])]
        .filter((item) => item.timelineGroup !== "completed")
        .sort((left, right) => appointmentTimeValue(left) - appointmentTimeValue(right)),
    [appointments]
  );

  const completedAppointments = useMemo(
    () =>
      [...(appointments || [])]
        .filter((item) => item.timelineGroup === "completed")
        .sort((left, right) => appointmentTimeValue(right) - appointmentTimeValue(left)),
    [appointments]
  );

  const featuredAppointment = upcomingAppointments[0] || completedAppointments[0] || null;

  return (
    <div className="stack-lg">
      <Card
        title={`Xin chào, ${profile?.fullName || "bệnh nhân"}`}
        subtitle="Trang tổng quan dành cho bệnh nhân sau đăng nhập"
        actions={[
          <Link key="booking" className="btn primary" to="/booking">Đặt lịch khám</Link>,
          <Link key="appointments" className="btn" to="/appointments">Xem lịch khám</Link>,
        ]}
      >
        <div className="grid stats-grid">
          <div className="stat-box">
            <div className="stat-label">Lịch sắp tới</div>
            <div className="stat-value">{upcomingAppointments.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đã khám</div>
            <div className="stat-value">{completedAppointments.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Bệnh án</div>
            <div className="stat-value">{records?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Kết quả xét nghiệm</div>
            <div className="stat-value">{labs?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Khoản cần thanh toán</div>
            <div className="stat-value">{unpaid.length}</div>
          </div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thông tin nhanh">
          <div className="list-rows">
            <div><strong>Mã bệnh nhân:</strong> {profile?._id || "-"}</div>
            <div><strong>Số điện thoại:</strong> {profile?.phone || "-"}</div>
            <div><strong>Email:</strong> {profile?.email || "-"}</div>
            <div><strong>Địa chỉ:</strong> {profile?.address || "-"}</div>
            <div><strong>Đơn thuốc:</strong> {prescriptions?.length || 0}</div>
          </div>
        </Card>

        <Card title={upcomingAppointments[0] ? "Lịch gần nhất sắp tới" : "Hoạt động gần nhất"}>
          {featuredAppointment ? (
            <div className="list-rows">
              <div><strong>Ngày:</strong> {featuredAppointment.dateText || featuredAppointment.createdAtText || "-"}</div>
              <div><strong>Khoa:</strong> {featuredAppointment.department?.name || "-"}</div>
              <div><strong>Bác sĩ:</strong> {featuredAppointment.staff?.fullName || "Chưa chọn"}</div>
              <div><strong>Khung giờ:</strong> {featuredAppointment.slot?.startTime || "-"} - {featuredAppointment.slot?.endTime || "-"}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={featuredAppointment.status} /></div>
              <div><strong>Lý do khám:</strong> {featuredAppointment.reason || "-"}</div>
            </div>
          ) : (
            <div className="muted">Bạn chưa có lịch khám nào.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
