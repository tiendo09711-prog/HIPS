import React from "react";
import Card from "../components/Card.jsx";

export default function ProfilePage({ profile }) {
  return (
    <div className="stack-lg">
      <Card title="Hồ sơ staff" subtitle="Đọc thông tin nhân sự được liên kết với tài khoản STAFF hiện tại">
        {!profile ? (
          <div className="muted">Không tìm thấy staff profile.</div>
        ) : (
          <div className="grid two-grid">
            <div className="list-rows">
              <div><strong>Họ tên:</strong> {profile.fullName || "-"}</div>
              <div><strong>Loại nhân sự:</strong> {profile.staffType || "-"}</div>
              <div><strong>Giới tính:</strong> {profile.gender || "-"}</div>
              <div><strong>Ngày sinh:</strong> {profile.dobText || "-"}</div>
            </div>
            <div className="list-rows">
              <div><strong>Khoa/phòng:</strong> {profile.department?.name || "-"}</div>
              <div><strong>Giấy phép:</strong> {profile.licenseNo || "-"}</div>
              <div><strong>Số điện thoại:</strong> {profile.phone || "-"}</div>
              <div><strong>Chuyên môn:</strong> {(profile.specialties || []).join(", ") || "-"}</div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
