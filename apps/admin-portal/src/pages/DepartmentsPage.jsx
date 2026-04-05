import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = {
  departmentCode: "",
  name: "",
  description: "",
  location: "",
  phone: "",
  isActive: true,
};

export default function DepartmentsPage({ items, onCreate, onUpdate, onDelete }) {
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
        await onUpdate(editingId, form);
        setMessage("Cập nhật khoa/phòng thành công.");
      } else {
        await onCreate(form);
        setMessage("Tạo khoa/phòng thành công.");
      }

      setForm(emptyForm);
      setEditingId("");
    } catch (err) {
      setError(err.message || "Lưu khoa/phòng thất bại");
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      departmentCode: item.departmentCode || "",
      name: item.name || "",
      description: item.description || "",
      location: item.location || "",
      phone: item.phone || "",
      isActive: !!item.isActive,
    });
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa khoa/phòng này?")) return;

    try {
      await onDelete(id);
      setMessage("Đã xóa khoa/phòng.");
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <Card title="Quản lý khoa/phòng">
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div>
              <label>Mã khoa/phòng</label>
              <input
                value={form.departmentCode}
                onChange={(e) => setForm((prev) => ({ ...prev, departmentCode: e.target.value }))}
              />
            </div>
            <div>
              <label>Tên khoa/phòng</label>
              <input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <label>Điện thoại</label>
              <input
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </div>
            <div>
              <label>Địa điểm</label>
              <input
                value={form.location}
                onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label>Mô tả</label>
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div>
            <label>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
              />{" "}
              Kích hoạt
            </label>
          </div>

          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}

          <div className="section-actions">
            <button className="btn primary">{editingId ? "Cập nhật" : "Tạo mới"}</button>
            {editingId ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setEditingId("");
                  setForm(emptyForm);
                }}
              >
                Hủy sửa
              </button>
            ) : null}
          </div>
        </form>
      </Card>

      <Card title="Danh sách khoa/phòng">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Địa điểm</th>
                <th>Điện thoại</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.departmentCode || "-"}</td>
                  <td>{item.name}</td>
                  <td>{item.location || "-"}</td>
                  <td>{item.phone || "-"}</td>
                  <td>
                    <StatusBadge value={item.isActive ? "ACTIVE" : "BLOCKED"} />
                  </td>
                  <td>
                    <div className="row compact-actions">
                      <button className="btn" onClick={() => startEdit(item)}>
                        Sửa
                      </button>
                      <button className="btn" onClick={() => handleDelete(item._id)}>
                        Xóa
                      </button>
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
