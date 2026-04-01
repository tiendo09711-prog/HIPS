import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function DashboardPage({ data }) {
  const { profile, appointments, records, labs, prescriptions, payments, notifications } = data;
  const unpaid = (payments || []).filter((item) => Number(item.amountOutstanding || 0) > 0);
  const unreadNotifications = (notifications || []).filter((item) => !item.isRead);
  const recentNotifications = (notifications || []).slice(0, 3);

  return (
    <div className="stack-lg">
      <Card
        title={`Xin chào, ${profile?.fullName || "bệnh nhân"}`}
        subtitle="Trang tổng quan dành cho bệnh nhân sau đăng nhập"
        actions={[
          <Link key="profile" className="btn primary" to="/profile">Xem hồ sơ</Link>,
          <Link key="appointments" className="btn" to="/appointments">Đặt / đổi lịch</Link>,
        ]}
      >
        <div className="grid stats-grid">
          <div className="stat-box">
            <div className="stat-label">Lịch sử khám</div>
            <div className="stat-value">{appointments?.length || 0}</div>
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
            <div className="stat-label">Đơn thuốc</div>
            <div className="stat-value">{prescriptions?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Khoản cần thanh toán</div>
            <div className="stat-value">{unpaid.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Thông báo chưa đọc</div>
            <div className="stat-value">{unreadNotifications.length}</div>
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
            <div><strong>Số CCCD / giấy tờ:</strong> {profile?.identityNo || "-"}</div>
            <div><strong>Số thẻ BHYT:</strong> {profile?.healthInsurance?.cardNumber || "-"}</div>
            <div><strong>Nơi ĐK ban đầu:</strong> {profile?.healthInsurance?.initialRegistrationPlace || "-"}</div>
          </div>
        </Card>

        <Card title="Lần khám gần nhất">
          {appointments?.[0] ? (
            <div className="list-rows">
              <div><strong>Ngày:</strong> {appointments[0].createdAtText || appointments[0].dateText || "-"}</div>
              <div><strong>Khoa:</strong> {appointments[0].department?.name || "-"}</div>
              <div><strong>Bác sĩ:</strong> {appointments[0].staff?.fullName || "Chưa chọn"}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={appointments[0].status} /></div>
              <div><strong>Lý do khám:</strong> {appointments[0].reason || "-"}</div>
            </div>
          ) : (
            <div className="muted">Chưa có lịch sử khám.</div>
          )}
        </Card>
      </div>

      <Card title="Thông báo gần đây">
        {!recentNotifications.length ? (
          <div className="muted">Chưa có thông báo mới.</div>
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
    </div>
  );
}
