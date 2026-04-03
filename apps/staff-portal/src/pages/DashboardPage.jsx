import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

const CLOSED_APPOINTMENT_STATUSES = ["CANCELLED", "NO_SHOW"];

function hasActiveAppointmentLink(item) {
  const appointmentStatus = String(item?.appointment?.status || item?.appointmentId?.status || "").toUpperCase();
  return !CLOSED_APPOINTMENT_STATUSES.includes(appointmentStatus);
}

function buildPrimaryActions(caps) {
  const actions = [];
  if (caps.canViewAssignedAppointments) actions.push(<Link key="appointments" className="btn primary" to="/appointments">Mở lịch hẹn</Link>);
  if (caps.canManageLabs) actions.push(<Link key="labs" className="btn" to="/labs">Xét nghiệm</Link>);
  if (caps.canAccessPrescriptions) actions.push(<Link key="rx" className="btn" to="/prescriptions">Đơn thuốc</Link>);
  if (caps.canManagePayments) actions.push(<Link key="payments" className="btn" to="/payments">Thu ngân</Link>);
  return actions;
}

export default function DashboardPage({ data }) {
  const { profile, schedules, appointments, labWorklist, prescriptionWorklist, paymentWorklist } = data;
  const caps = getStaffCapabilities(profile);
  const primaryActions = buildPrimaryActions(caps);
  const openAppointments = appointments.filter((item) => ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(item.status));
  const activeLabs = labWorklist.filter((item) => item.status !== "VERIFIED" && item.status !== "CANCELLED" && hasActiveAppointmentLink(item));
  const pendingPrescriptions = prescriptionWorklist.filter((item) => item.dispensingStatus !== "DISPENSED" && hasActiveAppointmentLink(item));
  const outstandingPayments = paymentWorklist.filter((item) => item.nextAction && hasActiveAppointmentLink(item));

  const priorityBlock = openAppointments[0]
    ? {
        title: openAppointments[0].patient?.fullName || "Bệnh nhân",
        detail: `${openAppointments[0].dateText} | ${openAppointments[0].slot?.startTime || "-"} - ${openAppointments[0].slot?.endTime || "-"}`,
        status: openAppointments[0].status,
      }
    : activeLabs[0]
      ? {
          title: activeLabs[0].orderName || activeLabs[0].testGroup || "Phiếu xét nghiệm",
          detail: activeLabs[0].patientId?.fullName || "-",
          status: activeLabs[0].status,
        }
      : pendingPrescriptions[0]
        ? {
            title: pendingPrescriptions[0].patientId?.fullName || "Đơn thuốc",
            detail: pendingPrescriptions[0].createdAtText || pendingPrescriptions[0]._id,
            status: pendingPrescriptions[0].dispensingStatus,
          }
        : outstandingPayments[0]
          ? {
              title: outstandingPayments[0].invoiceNumber || outstandingPayments[0]._id,
              detail: outstandingPayments[0].patient?.fullName || "-",
              status: outstandingPayments[0].settlementStatus || outstandingPayments[0].status,
            }
          : null;

  return (
    <div className="stack-lg">
      <PageHero
        title={`Xin chào, ${profile?.fullName || "staff"}`}
        description={caps.label}
        actions={primaryActions}
        stats={[
          { label: "Lịch làm việc", value: schedules.length },
          { label: "Lịch hẹn mở", value: openAppointments.length },
          { label: "Lab đang chạy", value: activeLabs.length },
          { label: "Tác vụ hỗ trợ", value: pendingPrescriptions.length + outstandingPayments.length },
        ]}
        aside={
          priorityBlock ? (
            <div className="staff-highlight-card">
              <h2 className="staff-highlight-title">{priorityBlock.title}</h2>
              <div className="staff-highlight-copy">{priorityBlock.detail}</div>
              <StatusBadge value={priorityBlock.status} />
            </div>
          ) : null
        }
      />

      <div className="grid two-grid">
        <Reveal delay={80}>
          <Card title="Thông tin staff">
            <div className="staff-info-list">
              <div className="staff-info-item">
                <div className="staff-info-label">Vai trò</div>
                <div className="staff-info-value">{caps.label}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Phòng ban</div>
                <div className="staff-info-value">{profile?.department?.name || "-"}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Chuyên môn</div>
                <div className="staff-info-value">{(profile?.specialties || []).join(", ") || "-"}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Liên hệ</div>
                <div className="staff-info-value">{profile?.phone || "-"}</div>
              </div>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={140}>
          <Card title="Ưu tiên hiện tại">
            {priorityBlock ? (
              <div className="staff-info-list">
                <div className="staff-info-item">
                  <div className="staff-info-label">Đối tượng</div>
                  <div className="staff-info-value">{priorityBlock.title}</div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Chi tiết</div>
                  <div className="staff-info-value">{priorityBlock.detail}</div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Trạng thái</div>
                  <div className="staff-info-value"><StatusBadge value={priorityBlock.status} /></div>
                </div>
              </div>
            ) : (
              <div className="staff-empty-state">Không có công việc cần xử lý.</div>
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
