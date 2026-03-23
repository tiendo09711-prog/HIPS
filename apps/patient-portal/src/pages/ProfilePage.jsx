import React, { useEffect, useState } from "react";
import Card from "../components/Card.jsx";

export default function ProfilePage({ profile, onSave }) {
  const [form, setForm] = useState(profile || {});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(profile || {});
  }, [profile]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await onSave(form);
      setMessage("Cập nhật hồ sơ thành công.");
    } catch (err) {
      setError(err.message || "Cập nhật thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Hồ sơ cá nhân" subtitle="Cho phép bệnh nhân tự cập nhật các thông tin liên hệ cơ bản">
      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Họ và tên</label>
            <input value={form.fullName || ""} onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))} />
          </div>
          <div>
            <label>Giới tính</label>
            <select value={form.gender || ""} onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}>
              <option value="">Chọn giới tính</option>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
              <option value="OTHER">Khác</option>
            </select>
          </div>
          <div>
            <label>Ngày sinh</label>
            <input type="date" value={form.dobInput || ""} onChange={(e) => setForm((p) => ({ ...p, dobInput: e.target.value }))} />
          </div>
          <div>
            <label>Số điện thoại</label>
            <input value={form.phone || ""} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
          </div>
          <div>
            <label>Email</label>
            <input value={form.email || ""} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
          </div>
          <div>
            <label>Số CCCD</label>
            <input value={form.identityNo || ""} onChange={(e) => setForm((p) => ({ ...p, identityNo: e.target.value }))} />
          </div>
        </div>

        <div>
          <label>Địa chỉ</label>
          <textarea rows="3" value={form.address || ""} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
        </div>

        <div className="grid two-grid">
          <div>
            <label>Người liên hệ khẩn cấp</label>
            <input
              value={form.emergencyContact?.name || ""}
              onChange={(e) => setForm((p) => ({ ...p, emergencyContact: { ...(p.emergencyContact || {}), name: e.target.value } }))}
            />
          </div>
          <div>
            <label>SĐT khẩn cấp</label>
            <input
              value={form.emergencyContact?.phone || ""}
              onChange={(e) => setForm((p) => ({ ...p, emergencyContact: { ...(p.emergencyContact || {}), phone: e.target.value } }))}
            />
          </div>
        </div>
        <div>
          <label>Quan hệ</label>
          <input
            value={form.emergencyContact?.relation || ""}
            onChange={(e) => setForm((p) => ({ ...p, emergencyContact: { ...(p.emergencyContact || {}), relation: e.target.value } }))}
          />
        </div>

        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}
        <button className="btn primary" disabled={saving}>{saving ? "Đang lưu..." : "Lưu hồ sơ"}</button>
      </form>
    </Card>
  );
}
