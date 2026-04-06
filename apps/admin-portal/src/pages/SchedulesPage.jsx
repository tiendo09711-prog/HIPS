import React, { useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = {
  staffId: "",
  departmentId: "",
  dateInput: "",
  status: "OPEN",
  slotsText: "08:00-09:00|10|0\n09:00-10:00|10|0",
};

function countSlots(text = "") {
  return String(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean).length;
}

export default function SchedulesPage({ items, doctors, departments, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const openCount = useMemo(() => items.filter((item) => item.status === "OPEN").length, [items]);
  const totalSlots = useMemo(() => items.reduce((sum, item) => sum + countSlots(item.slotsText), 0), [items]);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      if (editingId) {
        await onUpdate(editingId, form);
        setMessage("Cập nhật lịch khám thành công.");
      } else {
        await onCreate(form);
        setMessage("Tạo lịch khám thành công.");
      }
      setEditingId("");
      setForm(emptyForm);
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu lịch khám thất bại");
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      staffId: item.staffId?._id || item.staffId || "",
      departmentId: item.departmentId?._id || item.departmentId || "",
      dateInput: item.dateInput || "",
      status: item.status || "OPEN",
      slotsText: item.slotsText || "",
    });
    setMessage("");
    setError("");
    setFormOpen(true);
  }

  function resetComposer() {
    setEditingId("");
    setForm(emptyForm);
    setFormOpen(false);
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa lịch khám này?")) return;
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      setMessage("Đã xóa lịch khám.");
      if (editingId === id) resetComposer();
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Scheduling"
        title="Quản lý lịch khám"
        description="Lịch khám được thu gọn theo từng ca để admin duyệt nhanh, chỉ mở khi cần xem slot chi tiết hay thao tác chỉnh sửa."
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => setFormOpen((prev) => !prev)}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo lịch khám"}
          </button>,
        ]}
        stats={[
          { label: "Tổng lịch", value: items.length },
          { label: "Đang mở", value: openCount },
          { label: "Đã đóng", value: items.length - openCount },
          { label: "Tổng slots", value: totalSlots },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Bác sĩ khả dụng</div>
              <div className="admin-aside-value">{doctors.length}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Khoa hỗ trợ</div>
              <div className="admin-aside-value">{departments.length}</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu lịch khám">
          <details className="admin-collapsible" open={formOpen} onToggle={(e) => setFormOpen(e.currentTarget.open)}>
            <summary className="admin-collapsible-summary">
              <div className="admin-collapsible-main">
                <div className="admin-collapsible-eyebrow">Composer</div>
                <div className="admin-collapsible-title">
                  {editingId ? "Đang chỉnh sửa lịch khám" : "Tạo lịch khám mới"}
                </div>
              </div>
              <div className="admin-collapsible-side">
                <span className="admin-summary-tag">{form.status}</span>
              </div>
            </summary>

            <div className="admin-collapsible-content">
              <form className="form" onSubmit={handleSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Bác sĩ</label>
                    <select value={form.staffId} onChange={(e) => setForm((p) => ({ ...p, staffId: e.target.value }))}>
                      <option value="">Chọn bác sĩ</option>
                      {doctors.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Khoa/phòng</label>
                    <select value={form.departmentId} onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}>
                      <option value="">Chọn khoa/phòng</option>
                      {departments.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Ngày</label>
                    <input type="date" value={form.dateInput} onChange={(e) => setForm((p) => ({ ...p, dateInput: e.target.value }))} />
                  </div>
                  <div>
                    <label>Trạng thái</label>
                    <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                      <option value="OPEN">OPEN</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label>Slots (mỗi dòng: HH:mm-HH:mm|capacity|bookedCount)</label>
                  <textarea rows="5" value={form.slotsText} onChange={(e) => setForm((p) => ({ ...p, slotsText: e.target.value }))} />
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary">{editingId ? "Cập nhật" : "Tạo mới"}</button>
                  {(editingId || formOpen) ? (
                    <button type="button" className="btn" onClick={resetComposer}>
                      Hủy
                    </button>
                  ) : null}
                </div>
              </form>
            </div>
          </details>
        </Card>
      </Reveal>

      <Reveal delay={140}>
        <Card title="Danh sách lịch khám">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có lịch khám nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">Schedule</div>
                      <div className="admin-collapsible-title">{item.dateInput || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.staffId?.fullName || "Chưa có bác sĩ"}</span>
                        <span>{item.departmentId?.name || "Chưa có khoa/phòng"}</span>
                        <span>{countSlots(item.slotsText)} slots</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Ngày</div>
                        <div className="admin-detail-value">{item.dateInput || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Bác sĩ</div>
                        <div className="admin-detail-value">{item.staffId?.fullName || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Khoa/phòng</div>
                        <div className="admin-detail-value">{item.departmentId?.name || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                    </div>

                    <div className="admin-rich-text">
                      <strong>Chi tiết slots</strong>
                      <pre className="pre-box top-gap">{item.slotsText || "-"}</pre>
                    </div>

                    <div className="section-actions">
                      <button className="btn" type="button" onClick={() => startEdit(item)}>
                        Sửa
                      </button>
                      <button className="btn" type="button" onClick={() => handleDelete(item._id)}>
                        Xóa
                      </button>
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
