import React, { useState } from "react";
import Card from "../components/Card.jsx";

const emptyPasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function validatePasswordForm(form) {
  if (!form.currentPassword) {
    return "Vui lòng nhập mật khẩu hiện tại.";
  }
  if (form.newPassword.length < 7) {
    return "Mật khẩu mới phải dài hơn 6 ký tự.";
  }
  if (!/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword)) {
    return "Mật khẩu mới phải có cả chữ và số.";
  }
  if (form.newPassword !== form.confirmPassword) {
    return "Xác nhận mật khẩu mới chưa khớp.";
  }
  return "";
}

export default function ProfilePage({ profile, onChangePassword }) {
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    const validationError = validatePasswordForm(passwordForm);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = await onChangePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setMessage(result?.message || "Đổi mật khẩu thành công.");
      setPasswordForm(emptyPasswordForm);
    } catch (err) {
      setError(err.message || "Đổi mật khẩu thất bại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack-lg">
      <Card title="Hồ sơ staff" subtitle="Đọc thông tin nhân sự được liên kết với tài khoản STAFF hiện tại">
        {!profile ? (
          <div className="muted">Không tìm thấy staff profile.</div>
        ) : (
          <div className="grid two-grid">
            <div className="list-rows">
              <div>
                <strong>Họ tên:</strong> {profile.fullName || "-"}
              </div>
              <div>
                <strong>Loại nhân sự:</strong> {profile.staffType || "-"}
              </div>
              <div>
                <strong>Giới tính:</strong> {profile.gender || "-"}
              </div>
              <div>
                <strong>Ngày sinh:</strong> {profile.dobText || "-"}
              </div>
              <div>
                <strong>Tài khoản đăng nhập:</strong> {profile.linkedAccount?.username || "-"}
              </div>
            </div>
            <div className="list-rows">
              <div>
                <strong>Khoa/phòng:</strong> {profile.department?.name || "-"}
              </div>
              <div>
                <strong>Giấy phép:</strong> {profile.licenseNo || "-"}
              </div>
              <div>
                <strong>Số điện thoại:</strong> {profile.phone || "-"}
              </div>
              <div>
                <strong>Chuyên môn:</strong> {(profile.specialties || []).join(", ") || "-"}
              </div>
              <div>
                <strong>Email tài khoản:</strong> {profile.linkedAccount?.email || "-"}
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card title="Đổi mật khẩu" subtitle="Mật khẩu mới phải dài hơn 6 ký tự và có cả chữ lẫn số.">
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div>
              <label>Mật khẩu hiện tại</label>
              <input
                type="password"
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                }
              />
            </div>
            <div>
              <label>Mật khẩu mới</label>
              <input
                type="password"
                autoComplete="new-password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
              />
            </div>
            <div>
              <label>Xác nhận mật khẩu mới</label>
              <input
                type="password"
                autoComplete="new-password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                }
              />
            </div>
          </div>

          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}

          <div className="section-actions">
            <button className="btn primary" disabled={saving}>
              {saving ? "Đang lưu..." : "Đổi mật khẩu"}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
