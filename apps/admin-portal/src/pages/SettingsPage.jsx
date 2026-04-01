import React, { useEffect, useState } from "react";
import Card from "../components/Card.jsx";

export default function SettingsPage({ settings, onSave }) {
  const [form, setForm] = useState(settings || {});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(settings || {});
  }, [settings]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      await onSave({
        ...form,
        appointmentCancelCutoffHours: Number(form.appointmentCancelCutoffHours || 0),
      });
      setMessage("Lưu cấu hình thành công.");
    } catch (err) {
      setError(err.message || "Lưu cấu hình thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card
      title="Cấu hình hệ thống"
      subtitle="Cập nhật thông tin tenant và chính sách đặt lịch dành cho patient portal."
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Mã đơn vị</label>
            <input value={form.code || ""} onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))} />
          </div>
          <div>
            <label>Tên bệnh viện</label>
            <input value={form.name || ""} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
          </div>
          <div>
            <label>Điện thoại</label>
            <input value={form.phone || ""} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div>
            <label>Cutoff hủy/đổi lịch (giờ)</label>
            <input
              type="number"
              min="0"
              value={form.appointmentCancelCutoffHours ?? 24}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  appointmentCancelCutoffHours: e.target.value,
                }))
              }
            />
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={!!form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
              />{" "}
              Hoạt động
            </label>
          </div>
        </div>

        <div>
          <label>Địa chỉ</label>
          <textarea
            rows="3"
            value={form.address || ""}
            onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
          />
        </div>

        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}

        <button className="btn primary" disabled={saving}>
          {saving ? "Đang lưu..." : "Lưu cấu hình"}
        </button>
      </form>
    </Card>
  );
}
