import React, { useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";

const emptyPasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function validatePasswordForm(form) {
  if (!form.currentPassword) return "Vui lòng nhập mật khẩu hiện tại.";
  if (form.newPassword.length < 7) return "Mật khẩu mới phải dài hơn 6 ký tự.";
  if (!/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword)) {
    return "Mật khẩu mới phải có cả chữ và số.";
  }
  if (form.newPassword !== form.confirmPassword) return "Xác nhận mật khẩu mới chưa khớp.";
  return "";
}

export default function ProfilePage({ profile, onChangePassword }) {
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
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
      <PageHero
        kicker="Hồ sơ cá nhân"
        title="Hồ sơ nhân sự"
        description="Thông tin nhận diện, chuyên môn và bảo mật tài khoản được sắp gọn để dễ kiểm tra và cập nhật khi cần."
      />

      <div className="grid two-grid">
        <Reveal delay={80}>
          <Card title="Thông tin cá nhân" subtitle="Tổng hợp các thông tin nhận diện và chuyên môn đang sử dụng trong hệ thống">
            {!profile ? (
              <div className="staff-empty-state">Không tìm thấy hồ sơ nhân sự.</div>
            ) : (
              <div className="staff-info-list">
                <div className="staff-info-item">
                  <div className="staff-info-label">Họ tên</div>
                  <div className="staff-info-value">{profile.fullName || "-"}</div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Giới tính / ngày sinh</div>
                  <div className="staff-info-value">
                    {profile.gender || "-"} | {profile.dobText || "-"}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Khoa phòng / chuyên môn</div>
                  <div className="staff-info-value">
                    {profile.department?.name || "-"} | {(profile.specialties || []).join(", ") || "-"}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Tài khoản / email</div>
                  <div className="staff-info-value">
                    {profile.linkedAccount?.username || "-"} | {profile.linkedAccount?.email || "-"}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Điện thoại / chứng chỉ</div>
                  <div className="staff-info-value">
                    {profile.phone || "-"} | {profile.licenseNo || "-"}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </Reveal>

        <Reveal delay={140}>
          <Card title="Đổi mật khẩu" subtitle="Biểu mẫu ngắn gọn, rõ ràng và an toàn cho việc cập nhật tài khoản">
            <form className="form" onSubmit={handleSubmit}>
              <div>
                <label>Mật khẩu hiện tại</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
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
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                />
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
        </Reveal>
      </div>
    </div>
  );
}
