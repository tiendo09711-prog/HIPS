import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = { email: "", username: "", password: "123456", role: "PATIENT", status: "ACTIVE" };

export default function UsersPage({ users, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa user này?")) return;
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      setMessage("Đã xóa user.");
      if (editingId === id) {
        setEditingId("");
        setForm(emptyForm);
      }
    } catch (err) {
      setError(err.message || "Xóa user thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <Card title="Quản lý người dùng" subtitle="Admin tạo tài khoản và phân role cho patient, staff, gov và admin">
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div><label>Email</label><input value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} /></div>
            <div><label>Username</label><input value={form.username} onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))} /></div>
            <div><label>Mật khẩu {editingId ? "(để trống nếu giữ nguyên)" : ""}</label><input value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} /></div>
            <div><label>Role</label><select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}><option value="ADMIN">ADMIN</option><option value="STAFF">STAFF</option><option value="PATIENT">PATIENT</option><option value="GOV">GOV</option></select></div>
            <div><label>Trạng thái</label><select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}><option value="ACTIVE">ACTIVE</option><option value="BLOCKED">BLOCKED</option></select></div>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <div className="section-actions">
            <button className="btn primary">{editingId ? "Cập nhật user" : "Tạo user"}</button>
            {editingId ? <button type="button" className="btn" onClick={() => { setEditingId(""); setForm(emptyForm); }}>Hủy sửa</button> : null}
          </div>
        </form>
      </Card>

      <Card title="Danh sách user">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Đăng nhập cuối</th><th>Tạo lúc</th><th></th></tr></thead>
            <tbody>
              {users.map((item) => (
                <tr key={item._id}>
                  <td>{item.username}</td>
                  <td>{item.email}</td>
                  <td>{item.role}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>{item.lastLoginAtText || "-"}</td>
                  <td>{item.createdAtText || "-"}</td>
                  <td>
                    <div className="row compact-actions">
                      <button className="btn" onClick={() => startEdit(item)}>Sửa</button>
                      <button className="btn" onClick={() => handleDelete(item._id)}>Xóa</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
