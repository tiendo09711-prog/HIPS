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
        setMessage("Cap nhat user thanh cong.");
      } else {
        await onCreate(form);
        setMessage("Tao user thanh cong.");
      }
      setForm(emptyForm);
      setEditingId("");
    } catch (err) {
      setError(err.message || "Luu user that bai");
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
    if (!window.confirm("Xoa user nay?")) return;
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      setMessage("Da xoa user.");
      if (editingId === id) {
        setEditingId("");
        setForm(emptyForm);
      }
    } catch (err) {
      setError(err.message || "Xoa user that bai");
    }
  }

  return (
    <div className="stack-lg">
      <Card title="Quan ly nguoi dung" subtitle="Admin tao tai khoan va phan role cho patient, staff, gov va admin">
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div><label>Email</label><input value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} /></div>
            <div><label>Username</label><input value={form.username} onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))} /></div>
            <div><label>Mat khau {editingId ? "(de trong neu giu nguyen)" : ""}</label><input value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} /></div>
            <div><label>Role</label><select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}><option value="ADMIN">ADMIN</option><option value="STAFF">STAFF</option><option value="PATIENT">PATIENT</option><option value="GOV">GOV</option></select></div>
            <div><label>Trang thai</label><select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}><option value="ACTIVE">ACTIVE</option><option value="BLOCKED">BLOCKED</option></select></div>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <div className="section-actions">
            <button className="btn primary">{editingId ? "Cap nhat user" : "Tao user"}</button>
            {editingId ? <button type="button" className="btn" onClick={() => { setEditingId(""); setForm(emptyForm); }}>Huy sua</button> : null}
          </div>
        </form>
      </Card>

      <Card title="Danh sach user">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Dang nhap cuoi</th><th>Tao luc</th><th></th></tr></thead>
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
                      <button className="btn" onClick={() => startEdit(item)}>Sua</button>
                      <button className="btn" onClick={() => handleDelete(item._id)}>Xoa</button>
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
