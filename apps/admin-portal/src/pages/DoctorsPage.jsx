import React, { useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = {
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
  if (value === "NURSE") return "Dieu duong";
  if (value === "TECH") return "Ky thuat vien";
  if (value === "PHARMACIST") return "Duoc si";
  if (value === "CASHIER") return "Thu ngan";
  return "Bac si";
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
        setMessage("Cap nhat nhan su thanh cong.");
      } else {
        const result = await onCreate(form);
        const account = result?.account;
        setMessage(account ? `Da tao ${account.username} / ${account.password}.` : "Tao nhan su thanh cong.");
      }
      setEditingId("");
      setForm(emptyForm);
    } catch (err) {
      setError(err.message || "Luu nhan su that bai");
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setMessage("");
    setError("");
    setForm({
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
    if (!window.confirm("Xoa nhan su nay va tai khoan staff lien ket?")) return;
    try {
      await onDelete(id);
      setMessage("Da xoa nhan su.");
    } catch (err) {
      setError(err.message || "Xoa that bai");
    }
  }

  return (
    <div className="stack-lg">
      <Card title="Quan ly nhan su y te" subtitle="Admin tao tai khoan staff theo tung vai tro: doctor, nurse, tech, pharmacist, cashier">
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div>
              <label>Loai nhan su</label>
              <select value={form.staffType} onChange={(e) => setForm((prev) => ({ ...prev, staffType: e.target.value }))}>
                <option value="DOCTOR">Doctor / Bac si</option>
                <option value="NURSE">Nurse / Dieu duong</option>
                <option value="TECH">Technician / Ky thuat vien</option>
                <option value="PHARMACIST">Pharmacist / Duoc si</option>
                <option value="CASHIER">Cashier / Thu ngan</option>
              </select>
            </div>
            <div>
              <label>Khoa/phong</label>
              <select value={form.departmentId} onChange={(e) => setForm((prev) => ({ ...prev, departmentId: e.target.value }))}>
                <option value="">Chon khoa/phong</option>
                {departments.map((dep) => <option key={dep._id} value={dep._id}>{dep.name}</option>)}
              </select>
            </div>
            <div><label>Ho ten</label><input value={form.fullName} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} /></div>
            <div><label>Dien thoai</label><input value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} /></div>
            <div><label>Chuyen mon</label><input value={form.specialtiesText} onChange={(e) => setForm((prev) => ({ ...prev, specialtiesText: e.target.value }))} /></div>
            <div><label>So chung chi</label><input value={form.licenseNo} onChange={(e) => setForm((prev) => ({ ...prev, licenseNo: e.target.value }))} /></div>
            <div>
              <label>Gioi tinh</label>
              <select value={form.gender} onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}>
                <option value="">Chon gioi tinh</option>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nu</option>
                <option value="OTHER">Khac</option>
              </select>
            </div>
            <div><label>Ngay sinh</label><input type="date" value={form.dobInput} onChange={(e) => setForm((prev) => ({ ...prev, dobInput: e.target.value }))} /></div>
          </div>

          <label>
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))} /> Kich hoat
          </label>

          <div className="muted">Tai khoan mac dinh se tao theo dang {getAccountHint(form.staffType)} va mat khau trung username.</div>

          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}

          <div className="section-actions">
            <button className="btn primary">{editingId ? "Cap nhat" : "Tao moi"}</button>
            {editingId ? <button type="button" className="btn" onClick={() => { setEditingId(""); setForm(emptyForm); }}>Huy sua</button> : null}
          </div>
        </form>
      </Card>

      <Card title="Danh sach nhan su">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ho ten</th>
                <th>Loai</th>
                <th>Tai khoan</th>
                <th>Khoa</th>
                <th>Chuyen mon</th>
                <th>Dien thoai</th>
                <th>Trang thai</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.fullName}</td>
                  <td>{getStaffTypeLabel(item.staffType)}</td>
                  <td>{item.userId?.username || "-"}</td>
                  <td>{item.departmentId?.name || "-"}</td>
                  <td>{item.specialtiesText || "-"}</td>
                  <td>{item.phone || "-"}</td>
                  <td><StatusBadge value={item.isActive ? "ACTIVE" : "BLOCKED"} /></td>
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
