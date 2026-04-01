import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function buildPrimaryActions(caps) {
  const actions = [];
  if (caps.canViewAssignedAppointments) {
    actions.push(<Link key="appointments" className="btn primary" to="/appointments">Mở lịch hẹn</Link>);
  }
  if (caps.canManageLabs) {
    actions.push(<Link key="labs" className="btn" to="/labs">Xem worklist lab</Link>);
  }
  if (caps.canAccessPrescriptions) {
    actions.push(<Link key="rx" className="btn" to="/prescriptions">Xem đơn thuốc</Link>);
  }
  if (caps.canManagePayments) {
    actions.push(<Link key="payments" className="btn" to="/payments">Xử lý thanh toán</Link>);
  }
  return actions;
}

export default function DashboardPage({ data }) {
  const { profile, schedules, appointments, labWorklist, prescriptionWorklist, paymentWorklist } = data;
  const caps = getStaffCapabilities(profile);
  const primaryActions = buildPrimaryActions(caps);
  const openAppointments = appointments.filter((item) => ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(item.status));
  const activeLabs = labWorklist.filter((item) => item.status !== "VERIFIED" && item.status !== "CANCELLED");
  const pendingPrescriptions = prescriptionWorklist.filter((item) => item.dispensingStatus !== "DISPENSED");
  const outstandingPayments = paymentWorklist.filter((item) => item.nextAction);

  return (
    <div className="stack-lg">
      <Card
        title={`Xin chào, ${profile?.fullName || "staff"}`}
        subtitle={`Không gian làm việc dành cho ${caps.label.toLowerCase()}`}
        actions={primaryActions}
      >
        <div className="grid stats-grid four-grid">
          <div className="stat-box">
            <div className="stat-label">Lịch làm việc</div>
            <div className="stat-value">{schedules.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lịch hẹn phụ trách</div>
            <div className="stat-value">{openAppointments.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lab cần xử lý</div>
            <div className="stat-value">{activeLabs.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Công việc thuốc / thu ngân</div>
            <div className="stat-value">{pendingPrescriptions.length + outstandingPayments.length}</div>
          </div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thông tin staff">
          <div className="list-rows">
            <div><strong>Họ tên:</strong> {profile?.fullName || "-"}</div>
            <div><strong>Vai trò:</strong> {caps.label}</div>
            <div><strong>Khoa:</strong> {profile?.department?.name || "-"}</div>
            <div><strong>Chuyên môn:</strong> {(profile?.specialties || []).join(", ") || "-"}</div>
            <div><strong>Số điện thoại:</strong> {profile?.phone || "-"}</div>
          </div>
        </Card>

        <Card title="Mức ưu tiên hiện tại">
          {openAppointments[0] ? (
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {openAppointments[0].patient?.fullName || "-"}</div>
              <div><strong>Ngày khám:</strong> {openAppointments[0].dateText}</div>
              <div><strong>Khung giờ:</strong> {openAppointments[0].slot?.startTime || "-"} - {openAppointments[0].slot?.endTime || "-"}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={openAppointments[0].status} /></div>
            </div>
          ) : activeLabs[0] ? (
            <div className="list-rows">
              <div><strong>Lab:</strong> {activeLabs[0].orderName || activeLabs[0].testGroup || "-"}</div>
              <div><strong>Bệnh nhân:</strong> {activeLabs[0].patientId?.fullName || "-"}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={activeLabs[0].status} /></div>
            </div>
          ) : pendingPrescriptions[0] ? (
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {pendingPrescriptions[0].patientId?.fullName || "-"}</div>
              <div><strong>Đơn thuốc:</strong> {pendingPrescriptions[0].createdAtText || pendingPrescriptions[0]._id}</div>
              <div><strong>Tình trạng:</strong> <StatusBadge value={pendingPrescriptions[0].dispensingStatus} /></div>
            </div>
          ) : outstandingPayments[0] ? (
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {outstandingPayments[0].patient?.fullName || "-"}</div>
              <div><strong>Hóa đơn:</strong> {outstandingPayments[0].invoiceNumber || outstandingPayments[0]._id}</div>
              <div><strong>Cần thu:</strong> {outstandingPayments[0].nextAction?.amount || 0}</div>
            </div>
          ) : (
            <div className="muted">Chưa có công việc cần xử lý.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
