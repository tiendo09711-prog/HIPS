import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function DashboardPage({ data }) {
  const { profile, appointments, records, labs, prescriptions, payments } = data;
  const unpaid = (payments || []).filter((item) => item.status !== "PAID");

  return (
    <div className="stack-lg">
      <Card
        title={`Xin chào, ${profile?.fullName || "bệnh nhân"}`}
        subtitle="Trang tổng quan dành cho bệnh nhân sau đăng nhập"
        actions={[
          <Link key="profile" className="btn primary" to="/profile">Xem hồ sơ</Link>,
          <Link key="appointments" className="btn" to="/appointments">Xem lịch sử khám</Link>,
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
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thông tin nhanh">
          <div className="list-rows">
            <div><strong>Mã bệnh nhân:</strong> {profile?._id || "-"}</div>
            <div><strong>Số điện thoại:</strong> {profile?.phone || "-"}</div>
            <div><strong>Email:</strong> {profile?.email || "-"}</div>
            <div><strong>Địa chỉ:</strong> {profile?.address || "-"}</div>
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
    </div>
  );
}
