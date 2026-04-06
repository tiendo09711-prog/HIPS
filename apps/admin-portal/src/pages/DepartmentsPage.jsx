import React, { useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = { name: "", description: "", location: "", phone: "", isActive: true };

export default function DepartmentsPage({ items, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const activeCount = useMemo(() => items.filter((item) => item.isActive).length, [items]);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      if (editingId) {
        await onUpdate(editingId, form);
        setMessage("Cập nhật khoa/phòng thành công.");
      } else {
        await onCreate(form);
        setMessage("Tạo khoa/phòng thành công.");
      }
      setForm(emptyForm);
      setEditingId("");
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu khoa/phòng thất bại");
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      name: item.name || "",
      description: item.description || "",
      location: item.location || "",
      phone: item.phone || "",
      isActive: !!item.isActive,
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
    if (!window.confirm("Xóa khoa/phòng này?")) return;
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      setMessage("Đã xóa khoa/phòng.");
      if (editingId === id) resetComposer();
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Departments"
        title="Quản lý khoa phòng"
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => setFormOpen((prev) => !prev)}>
            {formOpen ? "Thu gọn biểu mẫu" : "Thêm khoa phòng"}
          </button>,
        ]}
        stats={[
          { label: "Tổng khoa/phòng", value: items.length },
          { label: "Đang hoạt động", value: activeCount },
          { label: "Tạm khóa", value: items.length - activeCount },
          { label: "Có số điện thoại", value: items.filter((item) => item.phone).length },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Mẫu bố cục</div>
              <div className="admin-aside-value">Gọn ở summary, đầy đủ ở phần mở rộng</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Trường chính</div>
              <div className="admin-aside-value">Tên, địa điểm, điện thoại, mô tả, trạng thái</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu khoa phòng">
          <details className="admin-collapsible" open={formOpen} onToggle={(e) => setFormOpen(e.currentTarget.open)}>
            <summary className="admin-collapsible-summary">
              <div className="admin-collapsible-main">
                <div className="admin-collapsible-eyebrow">Composer</div>
                <div className="admin-collapsible-title">
                  {editingId ? "Đang chỉnh sửa khoa/phòng" : "Tạo khoa/phòng mới"}
                </div>
              </div>
              <div className="admin-collapsible-side">
                <span className="admin-summary-tag">{editingId ? "Edit mode" : "Create mode"}</span>
              </div>
            </summary>

            <div className="admin-collapsible-content">
              <form className="form" onSubmit={handleSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Tên khoa/phòng</label>
                    <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div>
                    <label>Điện thoại</label>
                    <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
                  </div>
                </div>

                <div>
                  <label>Địa điểm</label>
                  <input value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
                </div>

                <div>
                  <label>Mô tả</label>
                  <textarea rows="3" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
                </div>

                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  Kích hoạt
                </label>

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
        <Card title="Danh sách khoa phòng">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có khoa/phòng nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">Department</div>
                      <div className="admin-collapsible-title">{item.name || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.location || "Chưa có địa điểm"}</span>
                        <span>{item.phone || "Chưa có số điện thoại"}</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.isActive ? "ACTIVE" : "BLOCKED"} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tên</div>
                        <div className="admin-detail-value">{item.name || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Địa điểm</div>
                        <div className="admin-detail-value">{item.location || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Điện thoại</div>
                        <div className="admin-detail-value">{item.phone || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.isActive ? "ACTIVE" : "BLOCKED"} />
                        </div>
                      </div>
                    </div>

                    <div className="admin-rich-text">
                      <strong>Mô tả</strong>
                      <div className="top-gap">{item.description || "Chưa có mô tả."}</div>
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
