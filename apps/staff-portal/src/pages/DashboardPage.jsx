import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

export default function DashboardPage({ data }) {
  const { profile, schedules, appointments } = data;
  const caps = getStaffCapabilities(profile);
  const pending = appointments.filter((item) => ["PENDING", "CONFIRMED"].includes(item.status));
  const checkedIn = appointments.filter((item) => item.status === "CHECKED_IN");

  const primaryActions = [
    <Link key="appointments" className="btn primary" to="/appointments">
      {caps.isDoctor ? "Vào khu khám bệnh" : "Vào khu tiếp nhận"}
    </Link>,
  ];

  if (caps.canTakeIntake) {
    primaryActions.push(
      <Link key="records" className="btn" to="/records">
        {caps.isDoctor ? "Mở bệnh án" : "Ghi nhận tiền khám"}
      </Link>
    );
  }

  if (caps.canPrescribe) {
    primaryActions.push(
      <Link key="prescriptions" className="btn" to="/prescriptions">Kê đơn</Link>
    );
  }

  return (
    <div className="stack-lg">
      <Card
        title={`Xin chào, ${profile?.fullName || "nhân viên y tế"}`}
        subtitle={caps.isDoctor ? "Không gian làm việc dành cho bác sĩ" : caps.isNurse ? "Không gian làm việc dành cho điều dưỡng" : "Trang tổng quan staff"}
        actions={primaryActions}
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
            <div className="stat-label">Chờ xử lý</div>
            <div className="stat-value">{pending.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đang khám/điều phối</div>
            <div className="stat-value">{checkedIn.length}</div>
          </div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thông tin staff">
          <div className="list-rows">
            <div><strong>Họ tên:</strong> {profile?.fullName || "-"}</div>
            <div><strong>Chức danh:</strong> {caps.label}</div>
            <div><strong>Khoa:</strong> {profile?.department?.name || "-"}</div>
            <div><strong>Chuyên môn:</strong> {(profile?.specialties || []).join(", ") || "-"}</div>
            <div><strong>Số điện thoại:</strong> {profile?.phone || "-"}</div>
          </div>
        </Card>

        <Card title={caps.isDoctor ? "Ca khám gần nhất" : "Ca tiếp nhận gần nhất"}>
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

      <Card title="Phân quyền theo staff type">
        <div className="grid two-grid">
          <div className="list-rows">
            <div><strong>{caps.isDoctor ? "Bác sĩ" : "Điều dưỡng"} được thấy:</strong></div>
            <div>• Lịch làm việc và lịch hẹn của chính mình</div>
            <div>• Thông tin bệnh nhân thuộc các ca được phân công</div>
            <div>• Ngữ cảnh hồ sơ của từng lịch hẹn</div>
          </div>
          <div className="list-rows">
            {caps.isDoctor ? (
              <>
                <div>• Chẩn đoán và cập nhật bệnh án đầy đủ</div>
                <div>• Kê và chỉnh sửa đơn thuốc</div>
                <div>• Được hoàn tất ca khám</div>
              </>
            ) : (
              <>
                <div>• Tiếp nhận/check-in bệnh nhân</div>
                <div>• Ghi nhận dấu hiệu sinh tồn và tiền sử ngắn</div>
                <div>• Không có quyền chẩn đoán, kê đơn hay hoàn tất ca khám</div>
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
