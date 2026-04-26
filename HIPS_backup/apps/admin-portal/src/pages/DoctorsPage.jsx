import React, { useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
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
  const [formOpen, setFormOpen] = useState(false);

  const activeCount = useMemo(() => items.filter((item) => item.isActive).length, [items]);
  const doctorCount = useMemo(() => items.filter((item) => item.staffType === "DOCTOR").length, [items]);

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
      setFormOpen(false);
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
    setFormOpen(true);
  }

  function resetComposer() {
    setEditingId("");
    setForm(emptyForm);
    setFormOpen(false);
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa nhân sự này và tài khoản staff liên kết?")) return;
    setMessage("");
    setError("");

    try {
      await onDelete(id);
      setMessage("Đã xóa nhân sự.");
      if (editingId === id) resetComposer();
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Staff Directory"
        title="Quản lý nhân sự y tế"
        description="Danh mục nhân sự được đồng bộ cùng bố cục với staff và patient, có phần tóm tắt rõ ràng và chi tiết mở rộng cho từng hồ sơ."
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => setFormOpen((prev) => !prev)}>
            {formOpen ? "Thu gọn biểu mẫu" : "Thêm nhân sự"}
          </button>,
        ]}
        stats={[
          { label: "Tổng nhân sự", value: items.length },
          { label: "Bác sĩ", value: doctorCount },
          { label: "Đang hoạt động", value: activeCount },
          { label: "Khoa phòng", value: departments.length },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Tài khoản mặc định</div>
              <div className="admin-aside-value">{getAccountHint(form.staffType)} / trùng username</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Vai trò hỗ trợ</div>
              <div className="admin-aside-value">Doctor, Nurse, Technician, Pharmacist, Cashier</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu nhân sự">
          <details className="admin-collapsible" open={formOpen} onToggle={(e) => setFormOpen(e.currentTarget.open)}>
            <summary className="admin-collapsible-summary">
              <div className="admin-collapsible-main">
                <div className="admin-collapsible-eyebrow">Composer</div>
                <div className="admin-collapsible-title">
                  {editingId ? "Đang chỉnh sửa hồ sơ nhân sự" : "Tạo hồ sơ nhân sự mới"}
                </div>
              </div>
              <div className="admin-collapsible-side">
                <span className="admin-summary-tag">{getStaffTypeLabel(form.staffType)}</span>
              </div>
            </summary>

            <div className="admin-collapsible-content">
              <form className="form" onSubmit={handleSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Mã nhân sự</label>
                    <input value={form.staffCode} onChange={(e) => setForm((prev) => ({ ...prev, staffCode: e.target.value }))} />
                  </div>
                  <div>
                    <label>Loại nhân sự</label>
                    <select value={form.staffType} onChange={(e) => setForm((prev) => ({ ...prev, staffType: e.target.value }))}>
                      <option value="DOCTOR">Doctor / Bác sĩ</option>
                      <option value="NURSE">Nurse / Điều dưỡng</option>
                      <option value="TECH">Technician / Kỹ thuật viên</option>
                      <option value="PHARMACIST">Pharmacist / Dược sĩ</option>
                      <option value="CASHIER">Cashier / Thu ngân</option>
                    </select>
                  </div>
                  <div>
                    <label>Khoa/phòng</label>
                    <select value={form.departmentId} onChange={(e) => setForm((prev) => ({ ...prev, departmentId: e.target.value }))}>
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
                    <input value={form.fullName} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} />
                  </div>
                  <div>
                    <label>Điện thoại</label>
                    <input value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
                  </div>
                  <div>
                    <label>Chuyên môn</label>
                    <input value={form.specialtiesText} onChange={(e) => setForm((prev) => ({ ...prev, specialtiesText: e.target.value }))} />
                  </div>
                  <div>
                    <label>Số chứng chỉ</label>
                    <input value={form.licenseNo} onChange={(e) => setForm((prev) => ({ ...prev, licenseNo: e.target.value }))} />
                  </div>
                  <div>
                    <label>Giới tính</label>
                    <select value={form.gender} onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}>
                      <option value="">Chọn giới tính</option>
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label>Ngày sinh</label>
                    <input type="date" value={form.dobInput} onChange={(e) => setForm((prev) => ({ ...prev, dobInput: e.target.value }))} />
                  </div>
                </div>

                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                  />
                  Kích hoạt
                </label>

                <div className="admin-form-hint">
                  Tài khoản mặc định sẽ tạo theo dạng <strong>{getAccountHint(form.staffType)}</strong> và mật khẩu trùng username.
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
        <Card title="Danh sách nhân sự">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có nhân sự nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">{item.staffCode || getStaffTypeLabel(item.staffType)}</div>
                      <div className="admin-collapsible-title">{item.fullName || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.departmentId?.name || "Chưa có khoa/phòng"}</span>
                        <span>{item.userId?.username || "Chưa có tài khoản"}</span>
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
                        <div className="admin-detail-label">Mã nhân sự</div>
                        <div className="admin-detail-value">{item.staffCode || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Loại nhân sự</div>
                        <div className="admin-detail-value">{getStaffTypeLabel(item.staffType)}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tài khoản</div>
                        <div className="admin-detail-value">{item.userId?.username || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Khoa/phòng</div>
                        <div className="admin-detail-value">{item.departmentId?.name || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Điện thoại</div>
                        <div className="admin-detail-value">{item.phone || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Chuyên môn</div>
                        <div className="admin-detail-value">{item.specialtiesText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Số chứng chỉ</div>
                        <div className="admin-detail-value">{item.licenseNo || "-"}</div>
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
