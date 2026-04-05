import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function getAppointmentTimestamp(item) {
  const date = item?.schedule?.date || item?.scheduleId?.date || item?.dateText || "";
  const startTime = item?.slot?.startTime || "00:00";
  if (!date) return null;

  const parsed = new Date(`${date}T${startTime}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getTime();
}

function maskIdentityNumber(value) {
  const cleaned = String(value || "").trim();
  if (!cleaned) return "-";
  if (cleaned.length <= 3) return "*".repeat(cleaned.length);
  return `${cleaned.slice(0, -3)}***`;
}

function calculateProfileCompleteness(profile) {
  const checkpoints = [
    profile?.fullName,
    profile?.phone,
    profile?.email,
    profile?.address,
    profile?.identityNo,
    profile?.healthInsurance?.cardNumber,
    profile?.healthInsurance?.initialRegistrationPlace,
  ];
  const completed = checkpoints.filter(Boolean).length;
  return Math.round((completed / checkpoints.length) * 100);
}

function getNotificationTypeLabel(value) {
  const labels = {
    PRESCRIPTION_READY: "Đơn thuốc",
    LAB_RESULT_READY: "Kết quả xét nghiệm",
    APPOINTMENT_REMINDER: "Nhắc lịch khám",
    APPOINTMENT_BOOKED: "Đặt lịch thành công",
    APPOINTMENT_RESCHEDULED: "Đổi lịch khám",
    APPOINTMENT_CANCELLED: "Hủy lịch khám",
  };
  return labels[String(value || "").toUpperCase()] || value || "Thông báo";
}

export default function DashboardPage({ data }) {
  const [referenceNow] = useState(() => Date.now());
  const { profile, appointments, records, labs, prescriptions, payments, notifications } = data;

  const unreadNotifications = (notifications || []).filter((item) => !item.isRead);
  const recentNotifications = (notifications || []).slice(0, 3);
  const patientCode = profile?.patientCode || profile?._id || "-";
  const profileCompleteness = calculateProfileCompleteness(profile);

  const upcomingAppointments = useMemo(
    () =>
      (appointments || [])
        .map((item) => ({
          item,
          timestamp: getAppointmentTimestamp(item),
        }))
        .filter(({ item, timestamp }) => {
          const status = String(item?.status || "").toUpperCase();
          return timestamp && timestamp >= referenceNow && !["CANCELLED", "DONE"].includes(status);
        })
        .sort((left, right) => left.timestamp - right.timestamp)
        .map(({ item }) => item),
    [appointments, referenceNow]
  );

  const settledUpcomingAppointments = upcomingAppointments.filter(
    (item) =>
      item?.billing?.paymentSummary?.isSettled ||
      String(item?.billing?.settlementStatus || "").toUpperCase() === "SETTLED"
  );

  const upcomingAppointment = upcomingAppointments[0] || null;
  const featuredAppointment = upcomingAppointment || appointments?.[0] || null;

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Khu vực bệnh nhân"
        title={`Xin chào, ${profile?.fullName || "bệnh nhân"}`}
        description="Theo dõi lịch khám, bệnh án, kết quả cận lâm sàng và các khoản thanh toán trong một không gian riêng tư, dễ đọc hơn và rõ ưu tiên hơn."
        actions={[
          <Link key="profile" className="btn primary" to="/profile">Xem hồ sơ</Link>,
          <Link key="booking" className="btn" to="/booking">Đặt lịch</Link>,
          <Link key="reschedule" className="btn" to="/reschedule">Đổi lịch</Link>,
        ]}
        stats={[
          {
            label: "Lịch khám",
            value: settledUpcomingAppointments.length,
            note: settledUpcomingAppointments.length ? "Đã thanh toán và còn hiệu lực" : "Chưa có lịch sắp tới đã thanh toán",
          },
          {
            label: "Bệnh án",
            value: records?.length || 0,
            note: `${labs?.length || 0} kết quả xét nghiệm`,
          },
          {
            label: "Cần thanh toán",
            value: (payments || []).filter((item) => Number(item.amountOutstanding || 0) > 0).length,
            note: `${payments?.length || 0} hóa đơn đã đồng bộ`,
          },
          {
            label: "Thông báo mới",
            value: unreadNotifications.length,
            note: `${prescriptions?.length || 0} đơn thuốc lưu trữ`,
          },
        ]}
        aside={
          <div className="patient-highlight-card">
            <div className="patient-kicker-badge">Hồ sơ đang hoạt động</div>
            <div className="patient-highlight-code">{patientCode}</div>
            <div className="patient-highlight-copy">
              Hồ sơ đã sẵn sàng cho các lần tái khám, kết quả xét nghiệm và nhắc hẹn quan trọng.
            </div>
            <div className="patient-highlight-meta patient-highlight-meta-grid">
              <span>Tiến độ hồ sơ</span>
              <span className="patient-highlight-inline-value">{profileCompleteness}%</span>
              <span>BHYT</span>
              <span className="patient-highlight-inline-value">
                {profile?.healthInsurance?.cardNumber ? "Đã cập nhật" : "Chờ bổ sung"}
              </span>
              <span>Nơi đăng ký</span>
              <span className="patient-highlight-inline-value">
                {profile?.healthInsurance?.initialRegistrationPlace || "Chưa cập nhật"}
              </span>
            </div>
          </div>
        }
      />

      <div className="grid two-grid patient-page-overview-grid">
        <Reveal delay={90}>
          <Card title="Thông tin nhanh" subtitle="Thông tin hành chính và BHYT được ưu tiên hiển thị">
            <div className="patient-info-list">
              <div className="patient-info-item">
                <div className="patient-info-label">Mã bệnh nhân</div>
                <div className="patient-info-value">{patientCode}</div>
              </div>
              <div className="patient-info-item">
                <div className="patient-info-label">Số điện thoại</div>
                <div className="patient-info-value">{profile?.phone || "-"}</div>
              </div>
              <div className="patient-info-item">
                <div className="patient-info-label">Email</div>
                <div className="patient-info-value">{profile?.email || "-"}</div>
              </div>
              <div className="patient-info-item">
                <div className="patient-info-label">Địa chỉ</div>
                <div className="patient-info-value">{profile?.address || "-"}</div>
              </div>
              <div className="patient-info-item">
                <div className="patient-info-label">Giấy tờ</div>
                <div className="patient-info-value">{maskIdentityNumber(profile?.identityNo)}</div>
              </div>
              <div className="patient-info-item">
                <div className="patient-info-label">Thẻ BHYT</div>
                <div className="patient-info-value">{profile?.healthInsurance?.cardNumber || "-"}</div>
              </div>
              <div className="patient-info-item">
                <div className="patient-info-label">Nơi đăng ký ban đầu</div>
                <div className="patient-info-value">{profile?.healthInsurance?.initialRegistrationPlace || "-"}</div>
              </div>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={150}>
          <Card title={upcomingAppointment ? "Lịch sắp tới" : "Lần khám gần nhất"} subtitle="Ưu tiên nhìn thấy lịch hẹn quan trọng nhất">
            {featuredAppointment ? (
              <div className="patient-info-list">
                <div className="patient-info-item">
                  <div className="patient-info-label">Ngày</div>
                  <div className="patient-info-value">{featuredAppointment.dateText || featuredAppointment.createdAtText || "-"}</div>
                </div>
                <div className="patient-info-item">
                  <div className="patient-info-label">Khoa</div>
                  <div className="patient-info-value">{featuredAppointment.department?.name || "-"}</div>
                </div>
                <div className="patient-info-item">
                  <div className="patient-info-label">Bác sĩ</div>
                  <div className="patient-info-value">{featuredAppointment.staff?.fullName || "Chưa chọn"}</div>
                </div>
                <div className="patient-info-item">
                  <div className="patient-info-label">Khung giờ</div>
                  <div className="patient-info-value">{featuredAppointment.slot?.startTime || "-"} - {featuredAppointment.slot?.endTime || "-"}</div>
                </div>
                <div className="patient-info-item">
                  <div className="patient-info-label">Trạng thái</div>
                  <div className="patient-info-value"><StatusBadge value={featuredAppointment.status} /></div>
                </div>
                <div className="patient-info-item">
                  <div className="patient-info-label">Lý do khám</div>
                  <div className="patient-info-value">{featuredAppointment.reason || "-"}</div>
                </div>
              </div>
            ) : (
              <div className="patient-empty-state">Chưa có lịch sử khám.</div>
            )}
          </Card>
        </Reveal>
      </div>

      <Reveal delay={210}>
        <Card
          title="Thông báo gần đây"
          subtitle="Nhắc lịch, kết quả và cập nhật hồ sơ được nhóm lại để dễ theo dõi"
          actions={<Link className="btn" to="/notifications">Mở tất cả</Link>}
        >
          {!recentNotifications.length ? (
            <div className="patient-empty-state">Chưa có thông báo mới.</div>
          ) : (
            <div className="stack-md">
              {recentNotifications.map((item) => (
                <div className="record-box" key={item._id}>
                  <div className="row">
                    <span className="badge">{getNotificationTypeLabel(item.type)}</span>
                    <StatusBadge value={item.status} />
                    {!item.isRead ? <span className="badge badge-warn">Mới</span> : null}
                  </div>
                  <strong>{item.title || "Thông báo"}</strong>
                  <div>{item.message || "-"}</div>
                  <div className="muted">{item.createdAtText || "-"}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
