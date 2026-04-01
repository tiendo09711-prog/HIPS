import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function buildPrimaryActions(caps) {
  const actions = [];
  if (caps.canViewAssignedAppointments) {
    actions.push(<Link key="appointments" className="btn primary" to="/appointments">Mo lich hen</Link>);
  }
  if (caps.canManageLabs) {
    actions.push(<Link key="labs" className="btn" to="/labs">Xem worklist lab</Link>);
  }
  if (caps.canAccessPrescriptions) {
    actions.push(<Link key="rx" className="btn" to="/prescriptions">Xem don thuoc</Link>);
  }
  if (caps.canManagePayments) {
    actions.push(<Link key="payments" className="btn" to="/payments">Xu ly thanh toan</Link>);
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
        title={`Xin chao, ${profile?.fullName || "staff"}`}
        subtitle={`Khong gian lam viec danh cho ${caps.label.toLowerCase()}`}
        actions={primaryActions}
      >
        <div className="grid stats-grid four-grid">
          <div className="stat-box">
            <div className="stat-label">Lich lam viec</div>
            <div className="stat-value">{schedules.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lich hen phu trach</div>
            <div className="stat-value">{openAppointments.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lab can xu ly</div>
            <div className="stat-value">{activeLabs.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Cong viec thuoc / thu ngan</div>
            <div className="stat-value">{pendingPrescriptions.length + outstandingPayments.length}</div>
          </div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thong tin staff">
          <div className="list-rows">
            <div><strong>Ho ten:</strong> {profile?.fullName || "-"}</div>
            <div><strong>Vai tro:</strong> {caps.label}</div>
            <div><strong>Khoa:</strong> {profile?.department?.name || "-"}</div>
            <div><strong>Chuyen mon:</strong> {(profile?.specialties || []).join(", ") || "-"}</div>
            <div><strong>So dien thoai:</strong> {profile?.phone || "-"}</div>
          </div>
        </Card>

        <Card title="Muc uu tien hien tai">
          {openAppointments[0] ? (
            <div className="list-rows">
              <div><strong>Benh nhan:</strong> {openAppointments[0].patient?.fullName || "-"}</div>
              <div><strong>Ngay kham:</strong> {openAppointments[0].dateText}</div>
              <div><strong>Khung gio:</strong> {openAppointments[0].slot?.startTime || "-"} - {openAppointments[0].slot?.endTime || "-"}</div>
              <div><strong>Trang thai:</strong> <StatusBadge value={openAppointments[0].status} /></div>
            </div>
          ) : activeLabs[0] ? (
            <div className="list-rows">
              <div><strong>Lab:</strong> {activeLabs[0].orderName || activeLabs[0].testGroup || "-"}</div>
              <div><strong>Benh nhan:</strong> {activeLabs[0].patientId?.fullName || "-"}</div>
              <div><strong>Trang thai:</strong> <StatusBadge value={activeLabs[0].status} /></div>
            </div>
          ) : pendingPrescriptions[0] ? (
            <div className="list-rows">
              <div><strong>Benh nhan:</strong> {pendingPrescriptions[0].patientId?.fullName || "-"}</div>
              <div><strong>Don thuoc:</strong> {pendingPrescriptions[0].createdAtText || pendingPrescriptions[0]._id}</div>
              <div><strong>Tinh trang:</strong> <StatusBadge value={pendingPrescriptions[0].dispensingStatus} /></div>
            </div>
          ) : outstandingPayments[0] ? (
            <div className="list-rows">
              <div><strong>Benh nhan:</strong> {outstandingPayments[0].patient?.fullName || "-"}</div>
              <div><strong>Hoa don:</strong> {outstandingPayments[0].invoiceNumber || outstandingPayments[0]._id}</div>
              <div><strong>Can thu:</strong> {outstandingPayments[0].nextAction?.amount || 0}</div>
            </div>
          ) : (
            <div className="muted">Chua co cong viec can xu ly.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
