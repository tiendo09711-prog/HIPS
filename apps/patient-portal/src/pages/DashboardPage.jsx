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

export default function DashboardPage({ data }) {
  const [referenceNow] = useState(() => Date.now());
  const { profile, appointments, records, labs, prescriptions, payments, notifications } = data;
  const cashierPending = (payments || []).filter(
    (item) =>
      Number(item.paymentSummary?.amountOutstanding ?? item.amountOutstanding ?? 0) > 0 &&
      Number(item.paymentSummary?.depositDue ?? item.depositDue ?? 0) === 0
  );
  const unreadNotifications = (notifications || []).filter((item) => !item.isRead);
  const recentNotifications = (notifications || []).slice(0, 3);

  const upcomingAppointment = useMemo(() => {
    const candidates = (appointments || [])
      .map((item) => ({
        item,
        timestamp: getAppointmentTimestamp(item),
      }))
      .filter(({ item, timestamp }) => {
        const status = String(item?.status || "").toUpperCase();
        return timestamp && timestamp >= referenceNow && !["CANCELLED", "DONE"].includes(status);
      })
      .sort((left, right) => left.timestamp - right.timestamp);

    return candidates[0]?.item || null;
  }, [appointments, referenceNow]);

  const featuredAppointment = upcomingAppointment || appointments?.[0] || null;
  const patientCode = profile?.patientCode || profile?.medicalRecordCode || profile?._id || "-";

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Patient Portal"
        title={`Xin chào, ${profile?.fullName || "bệnh nhân"}`}
        description="Theo dõi lịch khám, bệnh án, kết quả cận lâm sàng và các khoản thanh toán trong một không gian riêng tư, dễ đọc hơn và rõ ưu tiên hơn."
        actions={[
          <Link key="profile" className="btn primary" to="/profile">Xem hồ sơ</Link>,
          <Link key="booking" className="btn" to="/booking">Đặt / đổi lịch</Link>,
          <Link key="notifications" className="btn" to="/notifications">Thông báo</Link>,
        ]}
        stats={[
          { label: "Lịch khám", value: appointments?.length || 0, note: upcomingAppointment ? "Đã có lịch sắp tới" : "Chưa có lịch mới" },
          { label: "Bệnh án", value: records?.length || 0, note: `${labs?.length || 0} kết quả xét nghiệm` },
          { label: "Cần thanh toán", value: cashierPending.length, note: `${payments?.length || 0} hóa đơn đã đồng bộ` },
          { label: "Thông báo mới", value: unreadNotifications.length, note: `${prescriptions?.length || 0} đơn thuốc lưu trữ` },
        ]}
        aside={
          <div className="patient-highlight-card">
            <div className="patient-kicker-badge">
              {upcomingAppointment ? "Lịch cần lưu ý" : "Hồ sơ đang hoạt động"}
            </div>
            <h2 className="patient-highlight-title">
              {upcomingAppointment ? (upcomingAppointment.department?.name || "Lịch sắp tới") : patientCode}
            </h2>
            <div className="patient-highlight-copy">
              {upcomingAppointment
                ? `${upcomingAppointment.dateText || "-"} | ${upcomingAppointment.slot?.startTime || "-"} - ${upcomingAppointment.slot?.endTime || "-"}`
                : "Theo dõi thông báo, lịch hẹn và tiến trình chăm sóc ngay trên dashboard."}
            </div>
            <div className="patient-highlight-meta">
              {upcomingAppointment ? (
                <>
                  <span>{upcomingAppointment.staff?.fullName || "Chưa phân công bác sĩ"}</span>
                  <StatusBadge value={upcomingAppointment.status} />
                </>
              ) : (
                <>
                  <span>Mã bệnh nhân</span>
                  <span className="patient-highlight-inline-value">{patientCode}</span>
                </>
              )}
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
                <div className="patient-info-value">{profile?.identityNo || "-"}</div>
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
                    <span className="badge">{item.type || "NOTICE"}</span>
                    <StatusBadge value={item.status} />
                    {!item.isRead ? <span className="badge badge-warn">UNREAD</span> : null}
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
