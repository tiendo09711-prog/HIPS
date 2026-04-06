import React from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function DashboardPage({ stats, settings }) {
  const totals = stats?.totals || {};
  const itemsByRole = stats?.itemsByRole || {};
  const recentAppointments = stats?.recentAppointments || [];

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Admin Center"
        title={settings?.name || "HIPS Admin Portal"}
        
        stats={[
          { label: "Người dùng", value: totals.users || 0 },
          { label: "Khoa phòng", value: totals.departments || 0 },
          { label: "Nhân sự", value: totals.doctors || 0 },
          { label: "Lịch khám", value: totals.schedules || 0 },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Mã đơn vị</div>
              <div className="admin-aside-value">{settings?.code || "-"}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Điện thoại</div>
              <div className="admin-aside-value">{settings?.phone || "-"}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Trạng thái tenant</div>
              <div className="admin-aside-value">
                <StatusBadge value={settings?.isActive ? "ACTIVE" : "BLOCKED"} />
              </div>
            </div>
          </div>
        }
      />

      <div className="admin-kpi-grid">
        <Reveal delay={80}>
          <div className="admin-kpi-card">
            <div className="admin-kpi-title">Lượt đặt khám</div>
            <div className="admin-kpi-value">{totals.appointments || 0}</div>
            <div className="admin-kpi-note">Tổng số lịch hẹn đang được hệ thống quản lý.</div>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <div className="admin-kpi-card">
            <div className="admin-kpi-title">Thanh toán đã trả</div>
            <div className="admin-kpi-value">{totals.paidPayments || 0}</div>
            <div className="admin-kpi-note">Theo dõi nhanh lượng hóa đơn đã tất toán.</div>
          </div>
        </Reveal>
        <Reveal delay={160}>
          <div className="admin-kpi-card">
            <div className="admin-kpi-title">Lịch hẹn gần đây</div>
            <div className="admin-kpi-value">{recentAppointments.length}</div>
            <div className="admin-kpi-note">Danh sách gần nhất để kiểm tra nhịp vận hành.</div>
          </div>
        </Reveal>
      </div>

      <div className="admin-overview-grid">
        <Reveal delay={200}>
          <Card title="Phân bổ vai trò người dùng" subtitle="Tỷ trọng tài khoản theo từng nhóm vận hành">
            <div className="staff-info-list">
              <div className="staff-info-item">
                <div className="staff-info-label">ADMIN</div>
                <div className="staff-info-value">{itemsByRole.ADMIN || 0}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">STAFF</div>
                <div className="staff-info-value">{itemsByRole.STAFF || 0}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">PATIENT</div>
                <div className="staff-info-value">{itemsByRole.PATIENT || 0}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">GOV</div>
                <div className="staff-info-value">{itemsByRole.GOV || 0}</div>
              </div>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={240}>
          <Card title="Thông tin bệnh viện" >
            <div className="staff-info-list">
              <div className="staff-info-item">
                <div className="staff-info-label">Tên đơn vị</div>
                <div className="staff-info-value">{settings?.name || "-"}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Địa chỉ</div>
                <div className="staff-info-value">{settings?.address || "-"}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Điện thoại</div>
                <div className="staff-info-value">{settings?.phone || "-"}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Mã tenant</div>
                <div className="staff-info-value">{settings?.code || "-"}</div>
              </div>
            </div>
          </Card>
        </Reveal>
      </div>

      <Reveal delay={280}>
        <Card title="Lịch hẹn gần nhất" >
          {!recentAppointments.length ? (
            <div className="admin-empty-state">Chưa có dữ liệu lịch hẹn gần đây.</div>
          ) : (
            <div>
              {recentAppointments.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">Appointment</div>
                      <div className="admin-collapsible-title">{item.patientId?.fullName || "Bệnh nhân"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.departmentId?.name || "Chưa có khoa"}</span>
                        <span>{item.reason || "Không có lý do khám"}</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Bệnh nhân</div>
                        <div className="admin-detail-value">{item.patientId?.fullName || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Khoa</div>
                        <div className="admin-detail-value">{item.departmentId?.name || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Lý do</div>
                        <div className="admin-detail-value">{item.reason || "-"}</div>
                      </div>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
