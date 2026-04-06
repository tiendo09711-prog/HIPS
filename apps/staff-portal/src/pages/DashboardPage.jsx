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
  if (caps.canViewAssignedAppointments) {
    actions.push(
      <Link key="appointments" className="btn primary" to="/appointments">
        Mở lịch hẹn
      </Link>
    );
  }
  if (caps.canManageLabs) {
    actions.push(
      <Link key="labs" className="btn" to="/labs">
        Xét nghiệm
      </Link>
    );
  }
  if (caps.canAccessPrescriptions) {
    actions.push(
      <Link key="rx" className="btn" to="/prescriptions">
        Đơn thuốc
      </Link>
    );
  }
  if (caps.canManagePayments) {
    actions.push(
      <Link key="payments" className="btn" to="/payments">
        Thu ngân
      </Link>
    );
  }
  return actions;
}

function getOperationalFocus({ caps, openAppointments, activeLabs, pendingPrescriptions, outstandingPayments }) {
  const items = [];

  if (caps.canViewAssignedAppointments) {
    items.push({
      title: caps.isNurse ? "Tiếp đón và điều phối đầu ca" : "Theo dõi lịch khám đang mở",
      note: openAppointments.length
        ? `${openAppointments.length} lịch hẹn cần bám sát trạng thái trong hôm nay.`
        : "Hiện chưa có lịch hẹn đang chờ xử lý.",
      count: openAppointments.length,
    });
  }

  if (caps.canManageLabs) {
    items.push({
      title: caps.isTechnician ? "Phiếu xét nghiệm đang chạy" : "Theo dõi chỉ định cận lâm sàng",
      note: activeLabs.length
        ? `${activeLabs.length} phiếu vẫn còn trong quy trình lấy mẫu, xử lý hoặc phát hành.`
        : "Không có phiếu xét nghiệm đang treo.",
      count: activeLabs.length,
    });
  }

  if (caps.canAccessPrescriptions) {
    items.push({
      title: caps.isPharmacist ? "Đơn chờ cấp phát" : "Đơn chờ duyệt hoặc hoàn tất",
      note: pendingPrescriptions.length
        ? `${pendingPrescriptions.length} đơn thuốc cần tiếp tục xử lý trong ca trực.`
        : "Kho đơn thuốc hiện đang thông thoáng.",
      count: pendingPrescriptions.length,
    });
  }

  if (caps.canManagePayments) {
    items.push({
      title: "Ca thu ngân cần xử lý",
      note: outstandingPayments.length
        ? `${outstandingPayments.length} hồ sơ có bước thanh toán đang chờ thu ngân hoàn tất.`
        : "Không có hóa đơn cần thu ngay lúc này.",
      count: outstandingPayments.length,
    });
  }

  return items;
}

export default function DashboardPage({ data }) {
  const { profile, schedules, appointments, labWorklist, prescriptionWorklist, paymentWorklist } = data;
  const caps = getStaffCapabilities(profile);
  const primaryActions = buildPrimaryActions(caps);
  const openAppointments = appointments.filter((item) => ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(item.status));
  const activeLabs = labWorklist.filter(
    (item) => item.status !== "VERIFIED" && item.status !== "CANCELLED" && hasActiveAppointmentLink(item)
  );
  const pendingPrescriptions = prescriptionWorklist.filter(
    (item) => item.dispensingStatus !== "DISPENSED" && hasActiveAppointmentLink(item)
  );
  const outstandingPayments = paymentWorklist.filter((item) => item.nextAction && hasActiveAppointmentLink(item));
  const operationalFocus = getOperationalFocus({
    caps,
    openAppointments,
    activeLabs,
    pendingPrescriptions,
    outstandingPayments,
  });
  const shiftSummary = [
    {
      label: "Vai trò vận hành",
      value: caps.label,
      note: profile?.staffType ? `Phân quyền theo nhóm ${profile.staffType}` : "Phân quyền theo hồ sơ staff",
    },
    {
      label: "Khoa / bộ phận",
      value: profile?.department?.name || "Điều phối liên khoa",
      note: (profile?.specialties || []).join(", ") || "Chưa cấu hình chuyên môn chi tiết",
    },
    {
      label: "Kênh liên hệ",
      value: profile?.phone || profile?.linkedAccount?.email || "-",
      note: profile?.linkedAccount?.email || "Theo dõi cập nhật qua tài khoản nội bộ",
    },
  ];

  const priorityBlock = openAppointments[0]
    ? {
        title: openAppointments[0].patient?.fullName || "Bệnh nhân",
        detail: `${openAppointments[0].dateText} | ${openAppointments[0].slot?.startTime || "-"} - ${openAppointments[0].slot?.endTime || "-"}`,
        status: openAppointments[0].status,
        note: openAppointments[0].reason || openAppointments[0].department?.name || "Cần xử lý sớm trong ca trực hiện tại.",
      }
    : activeLabs[0]
      ? {
          title: activeLabs[0].orderName || activeLabs[0].testGroup || "Phiếu xét nghiệm",
          detail: activeLabs[0].patientId?.fullName || "-",
          status: activeLabs[0].status,
          note: activeLabs[0].summary || activeLabs[0].indication || "Phiếu xét nghiệm đang được theo dõi.",
        }
      : pendingPrescriptions[0]
        ? {
            title: pendingPrescriptions[0].patientId?.fullName || "Đơn thuốc",
            detail: pendingPrescriptions[0].createdAtText || pendingPrescriptions[0]._id,
            status: pendingPrescriptions[0].dispensingStatus,
            note: pendingPrescriptions[0].reviewNote || "Đơn thuốc cần được tiếp tục xử lý trong quy trình.",
          }
        : outstandingPayments[0]
          ? {
              title: outstandingPayments[0].invoiceNumber || outstandingPayments[0]._id,
              detail: outstandingPayments[0].patient?.fullName || "-",
              status: outstandingPayments[0].settlementStatus || outstandingPayments[0].status,
              note: outstandingPayments[0].cashierBlockedReason || "Ca thu ngân đang chờ hoàn tất.",
            }
          : null;

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Điều phối nghiệp vụ"
        title={`Xin chào, ${profile?.fullName || "staff"}`}
        description="Tất cả điểm chạm trong ca trực được gom lại theo mức ưu tiên để staff nhìn nhanh hàng chờ, mở đúng hồ sơ và xử lý liền mạch hơn."
        actions={primaryActions}
        stats={[
          {
            label: "Lịch làm việc",
            value: schedules.length,
            note: schedules.length ? "Đã đồng bộ theo hồ sơ staff" : "Chưa có lịch phân ca",
          },
          {
            label: "Lịch hẹn mở",
            value: openAppointments.length,
            note: openAppointments.length ? "Ưu tiên cập nhật đúng trạng thái" : "Không có lịch hẹn treo",
          },
          {
            label: "Lab đang chạy",
            value: activeLabs.length,
            note: activeLabs.length ? "Theo dõi xuyên suốt từ lấy mẫu tới phát hành" : "Không có phiếu đang xử lý",
          },
          {
            label: "Tác vụ hỗ trợ",
            value: pendingPrescriptions.length + outstandingPayments.length,
            note: "Gồm đơn thuốc và thanh toán cần hoàn tất",
          },
        ]}
        aside={
          priorityBlock ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Ưu tiên hiện tại</div>
              <h2 className="staff-highlight-title">{priorityBlock.title}</h2>
              <div className="staff-highlight-copy">{priorityBlock.detail}</div>
              <div className="staff-highlight-copy">{priorityBlock.note}</div>
              <StatusBadge value={priorityBlock.status} />
            </div>
          ) : (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Trạng thái ca trực</div>
              <h2 className="staff-highlight-title">Không có điểm nghẽn mở</h2>
              <div className="staff-highlight-copy">
                Hệ thống chưa ghi nhận hồ sơ cần ưu tiên ngay. Bạn có thể mở theo danh mục nghiệp vụ để kiểm tra chủ động.
              </div>
            </div>
          )
        }
      />

      <Reveal delay={70}>
        <div className="staff-kpi-strip">
          {shiftSummary.map((item) => (
            <div className="staff-kpi-card" key={item.label}>
              <div className="staff-kpi-title">{item.label}</div>
              <div className="staff-kpi-value">{item.value}</div>
              <div className="staff-kpi-note">{item.note}</div>
            </div>
          ))}
          <div className="staff-kpi-card">
            <div className="staff-kpi-title">Nhịp xử lý hiện tại</div>
            <div className="staff-kpi-value">{operationalFocus.reduce((sum, item) => sum + item.count, 0)}</div>
            <div className="staff-kpi-note">Tổng số đầu việc đang hiện trên các luồng nghiệp vụ được cấp quyền.</div>
          </div>
        </div>
      </Reveal>

      <div className="grid two-grid">
        <Reveal delay={80}>
          <Card
            title="Tổng quan ca trực"
            subtitle="Những thông tin nền cần sẵn sàng khi staff mở portal và bắt đầu xử lý hồ sơ"
          >
            <div className="staff-summary-grid">
              {shiftSummary.map((item) => (
                <div className="staff-summary-item" key={item.label}>
                  <div className="staff-summary-label">{item.label}</div>
                  <div className="staff-summary-value">{item.value}</div>
                  <div className="staff-summary-note">{item.note}</div>
                </div>
              ))}
            </div>
          </Card>
        </Reveal>

        <Reveal delay={140}>
          <Card
            title="Luồng việc đang mở"
            subtitle="Các đầu việc được gom theo quyền hạn để nhìn nhanh nơi nào đang cần ưu tiên"
          >
            {!operationalFocus.length ? (
              <div className="staff-empty-state">Không có dữ liệu nghiệp vụ để hiển thị.</div>
            ) : (
              <div className="staff-flow-list">
                {operationalFocus.map((item) => (
                  <div className="staff-flow-item" key={item.title}>
                    <div className="staff-flow-copy">
                      <div className="staff-flow-title">{item.title}</div>
                      <div className="staff-flow-note">{item.note}</div>
                    </div>
                    <div className="staff-flow-count">{item.count}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
