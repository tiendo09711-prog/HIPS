import React, { useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = { email: "", username: "", password: "123456", role: "PATIENT", status: "ACTIVE" };

export default function UsersPage({ users, stats, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const roleCounts = stats?.itemsByRole || {};
  const blockedCount = useMemo(
    () => (users || []).filter((item) => String(item.status).toUpperCase() === "BLOCKED").length,
    [users]
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      if (editingId) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await onUpdate(editingId, payload);
        setMessage("Cập nhật user thành công.");
      } else {
        await onCreate(form);
        setMessage("Tạo user thành công.");
      }
      setForm(emptyForm);
      setEditingId("");
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu user thất bại");
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      email: item.email || "",
      username: item.username || "",
      password: "",
      role: item.role || "PATIENT",
      status: item.status || "ACTIVE",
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
    if (!window.confirm("Xóa user này?")) return;
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      setMessage("Đã xóa user.");
      if (editingId === id) {
        resetComposer();
      }
    } catch (err) {
      setError(err.message || "Xóa user thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Identity & Access"
        title="Quản lý người dùng"
      
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => setFormOpen((prev) => !prev)}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo tài khoản mới"}
          </button>,
        ]}
        stats={[
          { label: "Tổng user", value: users.length },
          { label: "Admin", value: roleCounts.ADMIN || 0 },
          { label: "Staff", value: roleCounts.STAFF || 0 },
          { label: "Đang khóa", value: blockedCount },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Patient</div>
              <div className="admin-aside-value">{roleCounts.PATIENT || 0}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Gov</div>
              <div className="admin-aside-value">{roleCounts.GOV || 0}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Mật khẩu mặc định</div>
              <div className="admin-aside-value">*****</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu tài khoản">
          <details className="admin-collapsible" open={formOpen} onToggle={(e) => setFormOpen(e.currentTarget.open)}>
            <summary className="admin-collapsible-summary">
              <div className="admin-collapsible-main">
                <div className="admin-collapsible-eyebrow">Composer</div>
                <div className="admin-collapsible-title">
                  {editingId ? "Đang chỉnh sửa tài khoản" : "Tạo tài khoản mới"}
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
                    <label>Email</label>
                    <input value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div>
                    <label>Username</label>
                    <input value={form.username} onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))} />
                  </div>
                  <div>
                    <label>Mật khẩu {editingId ? "(để trống nếu giữ nguyên)" : ""}</label>
                    <input value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} />
                  </div>
                  <div>
                    <label>Role</label>
                    <select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}>
                      <option value="ADMIN">ADMIN</option>
                      <option value="STAFF">STAFF</option>
                      <option value="PATIENT">PATIENT</option>
                      <option value="GOV">GOV</option>
                    </select>
                  </div>
                  <div>
                    <label>Trạng thái</label>
                    <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="BLOCKED">BLOCKED</option>
                    </select>
                  </div>
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary">{editingId ? "Cập nhật user" : "Tạo user"}</button>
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
        <Card title="Danh sách tài khoản">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!users.length ? (
            <div className="admin-empty-state">Chưa có user nào.</div>
          ) : (
            <div>
              {users.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">{item.role || "USER"}</div>
                      <div className="admin-collapsible-title">{item.username || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.email || "-"}</span>
                        <span>Đăng nhập cuối: {item.lastLoginAtText || "-"}</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Username</div>
                        <div className="admin-detail-value">{item.username || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Email</div>
                        <div className="admin-detail-value">{item.email || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Vai trò</div>
                        <div className="admin-detail-value">{item.role || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tạo lúc</div>
                        <div className="admin-detail-value">{item.createdAtText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Đăng nhập cuối</div>
                        <div className="admin-detail-value">{item.lastLoginAtText || "-"}</div>
                      </div>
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
