import React, { useEffect, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function SettingsPage({ settings, stats, onSave }) {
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
    <div className="stack-lg">
      <PageHero
        kicker="Tenant Settings"
        title="Cấu hình hệ thống"
        description="Trang cấu hình cũng được đưa về cùng bố cục với staff portal, giữ phần nhập liệu rõ ràng và phần tóm tắt ở khối nổi bên cạnh."
        stats={[
          { label: "Mã đơn vị", value: settings?.code || "-" },
          { label: "Hoạt động", value: settings?.isActive ? "Có" : "Không" },
          { label: "Cutoff hủy lịch", value: `${settings?.appointmentCancelCutoffHours ?? 24}h` },
          { label: "Người dùng", value: stats?.totals?.users || 0 },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Tenant</div>
              <div className="admin-aside-value">{settings?.name || "-"}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Trạng thái</div>
              <div className="admin-aside-value">
                <StatusBadge value={settings?.isActive ? "ACTIVE" : "BLOCKED"} />
              </div>
            </div>
          </div>
        }
      />

      <div className="admin-overview-grid">
        <Reveal delay={80}>
          <Card title="Thông tin hiện tại" subtitle="Snapshot đang được các portal dùng chung">
            <div className="staff-info-list">
              <div className="staff-info-item">
                <div className="staff-info-label">Mã đơn vị</div>
                <div className="staff-info-value">{settings?.code || "-"}</div>
              </div>
              <div className="staff-info-item">
                <div className="staff-info-label">Tên bệnh viện</div>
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
            </div>
          </Card>
        </Reveal>

        <Reveal delay={140}>
          <Card
            title="Cập nhật cấu hình"
            subtitle="Giữ nguyên logic lưu cũ, chỉ đổi phần trình bày theo bộ UI mới"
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
              </div>

              <div>
                <label>Địa chỉ</label>
                <textarea rows="3" value={form.address || ""} onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))} />
              </div>

              <label className="admin-checkbox-row">
                <input
                  type="checkbox"
                  checked={!!form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                Hoạt động
              </label>

              {message ? <div className="success-box">{message}</div> : null}
              {error ? <div className="error-box">{error}</div> : null}

              <button className="btn primary" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu cấu hình"}
              </button>
            </form>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
