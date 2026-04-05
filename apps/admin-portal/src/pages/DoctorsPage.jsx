import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = {
  staffCode: "",
  staffType: "DOCTOR",
  fullName: "",
  departmentId: "",
  specialtiesText: "",
  phone: "",
  licenseNo: "",
  gender: "",
  dobInput: "",
  isActive: true,
};

function getStaffTypeLabel(value) {
  if (value === "NURSE") return "Điều dưỡng";
  if (value === "TECH") return "Kỹ thuật viên";
  if (value === "PHARMACIST") return "Dược sĩ";
  if (value === "CASHIER") return "Thu ngân";
  return "Bác sĩ";
}

function getAccountHint(staffType) {
  if (staffType === "NURSE") return "nurse01";
  if (staffType === "TECH") return "tech01";
  if (staffType === "PHARMACIST") return "pharm01";
  if (staffType === "CASHIER") return "cashier01";
  return "doctor01";
}

export default function DoctorsPage({ items, departments, onCreate, onUpdate, onDelete }) {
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
        setMessage("Cập nhật nhân sự thành công.");
      } else {
        const result = await onCreate(form);
        const account = result?.account;
        setMessage(account ? `Đã tạo ${account.username} / ${account.password}.` : "Tạo nhân sự thành công.");
      }

      setEditingId("");
      setForm(emptyForm);
    } catch (err) {
      setError(err.message || "Lưu nhân sự thất bại");
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setMessage("");
    setError("");
    setForm({
      staffCode: item.staffCode || "",
      staffType: item.staffType || "DOCTOR",
      fullName: item.fullName || "",
      departmentId: item.departmentId?._id || item.departmentId || "",
      specialtiesText: item.specialtiesText || "",
      phone: item.phone || "",
      licenseNo: item.licenseNo || "",
      gender: item.gender || "",
      dobInput: item.dobInput || "",
      isActive: !!item.isActive,
    });
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa nhân sự này và tài khoản staff liên kết?")) return;

    try {
      await onDelete(id);
      setMessage("Đã xóa nhân sự.");
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <Card
        title="Quản lý nhân sự y tế"
        subtitle="Admin tạo tài khoản staff theo từng vai trò: doctor, nurse, tech, pharmacist, cashier"
      >
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div>
              <label>Mã nhân sự</label>
              <input
                value={form.staffCode}
                onChange={(e) => setForm((prev) => ({ ...prev, staffCode: e.target.value }))}
              />
            </div>
            <div>
              <label>Loại nhân sự</label>
              <select
                value={form.staffType}
                onChange={(e) => setForm((prev) => ({ ...prev, staffType: e.target.value }))}
              >
                <option value="DOCTOR">Doctor / Bác sĩ</option>
                <option value="NURSE">Nurse / Điều dưỡng</option>
                <option value="TECH">Technician / Kỹ thuật viên</option>
                <option value="PHARMACIST">Pharmacist / Dược sĩ</option>
                <option value="CASHIER">Cashier / Thu ngân</option>
              </select>
            </div>
            <div>
              <label>Khoa/phòng</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm((prev) => ({ ...prev, departmentId: e.target.value }))}
              >
                <option value="">Chọn khoa/phòng</option>
                {departments.map((dep) => (
                  <option key={dep._id} value={dep._id}>
                    {dep.departmentCode ? `${dep.departmentCode} - ${dep.name}` : dep.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Họ tên</label>
              <input
                value={form.fullName}
                onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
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
              <label>Chuyên môn</label>
              <input
                value={form.specialtiesText}
                onChange={(e) => setForm((prev) => ({ ...prev, specialtiesText: e.target.value }))}
              />
            </div>
            <div>
              <label>Số chứng chỉ</label>
              <input
                value={form.licenseNo}
                onChange={(e) => setForm((prev) => ({ ...prev, licenseNo: e.target.value }))}
              />
            </div>
            <div>
              <label>Giới tính</label>
              <select
                value={form.gender}
                onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}
              >
                <option value="">Chọn giới tính</option>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
                <option value="OTHER">Khác</option>
              </select>
            </div>
            <div>
              <label>Ngày sinh</label>
              <input
                type="date"
                value={form.dobInput}
                onChange={(e) => setForm((prev) => ({ ...prev, dobInput: e.target.value }))}
              />
            </div>
          </div>

          <label>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
            />{" "}
            Kích hoạt
          </label>

          <div className="muted">
            Tài khoản mặc định sẽ tạo theo dạng {getAccountHint(form.staffType)} và mật khẩu trùng username.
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

      <Card title="Danh sách nhân sự">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Họ tên</th>
                <th>Loại</th>
                <th>Tài khoản</th>
                <th>Khoa</th>
                <th>Chuyên môn</th>
                <th>Điện thoại</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.staffCode || "-"}</td>
                  <td>{item.fullName}</td>
                  <td>{getStaffTypeLabel(item.staffType)}</td>
                  <td>{item.userId?.username || "-"}</td>
                  <td>{item.departmentId?.name || "-"}</td>
                  <td>{item.specialtiesText || "-"}</td>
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
