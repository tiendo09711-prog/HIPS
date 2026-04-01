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
        title={`Xin chao, ${profile?.fullName || "benh nhan"}`}
        subtitle="Trang tong quan danh cho benh nhan sau dang nhap"
        actions={[
          <Link key="profile" className="btn primary" to="/profile">Xem ho so</Link>,
          <Link key="appointments" className="btn" to="/appointments">Dat / doi lich</Link>,
        ]}
      >
        <div className="grid stats-grid">
          <div className="stat-box">
            <div className="stat-label">Lich su kham</div>
            <div className="stat-value">{appointments?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Benh an</div>
            <div className="stat-value">{records?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Ket qua xet nghiem</div>
            <div className="stat-value">{labs?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Don thuoc</div>
            <div className="stat-value">{prescriptions?.length || 0}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Khoan can thanh toan</div>
            <div className="stat-value">{unpaid.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Thong bao chua doc</div>
            <div className="stat-value">{unreadNotifications.length}</div>
          </div>
        </div>
      </Card>

      <div className="grid two-grid">
        <Card title="Thong tin nhanh">
          <div className="list-rows">
            <div><strong>Ma benh nhan:</strong> {profile?._id || "-"}</div>
            <div><strong>So dien thoai:</strong> {profile?.phone || "-"}</div>
            <div><strong>Email:</strong> {profile?.email || "-"}</div>
            <div><strong>Dia chi:</strong> {profile?.address || "-"}</div>
            <div><strong>So CCCD / giay to:</strong> {profile?.identityNo || "-"}</div>
            <div><strong>So the BHYT:</strong> {profile?.healthInsurance?.cardNumber || "-"}</div>
            <div><strong>Noi DK ban dau:</strong> {profile?.healthInsurance?.initialRegistrationPlace || "-"}</div>
          </div>
        </Card>

        <Card title="Lan kham gan nhat">
          {appointments?.[0] ? (
            <div className="list-rows">
              <div><strong>Ngay:</strong> {appointments[0].createdAtText || appointments[0].dateText || "-"}</div>
              <div><strong>Khoa:</strong> {appointments[0].department?.name || "-"}</div>
              <div><strong>Bac si:</strong> {appointments[0].staff?.fullName || "Chua chon"}</div>
              <div><strong>Trang thai:</strong> <StatusBadge value={appointments[0].status} /></div>
              <div><strong>Ly do kham:</strong> {appointments[0].reason || "-"}</div>
            </div>
          ) : (
            <div className="muted">Chua co lich su kham.</div>
          )}
        </Card>
      </div>

      <Card title="Thong bao gan day">
        {!recentNotifications.length ? (
          <div className="muted">Chua co thong bao moi.</div>
        ) : (
          <div className="stack-md">
            {recentNotifications.map((item) => (
              <div className="record-box" key={item._id}>
                <div className="row">
                  <span className="badge">{item.type || "NOTICE"}</span>
                  <StatusBadge value={item.status} />
                  {!item.isRead ? <span className="badge badge-warn">UNREAD</span> : null}
                </div>
                <strong>{item.title || "Thong bao"}</strong>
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
