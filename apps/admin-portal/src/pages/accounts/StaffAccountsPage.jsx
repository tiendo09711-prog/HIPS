import React, { useMemo, useState } from "react";
import Card from "../../components/Card.jsx";
import PageHero from "../../components/PageHero.jsx";
import Reveal from "../../components/Reveal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import {
  buildNextStaffCodePreview,
  getStaffTypeAccountHint,
  getStaffTypeLabel,
  STAFF_TYPE_OPTIONS,
} from "./accountConfig.js";

function createEmptyForm(staffType = "DOCTOR") {
  return {
    staffCode: "",
    staffType,
    fullName: "",
    departmentId: "",
    specialtiesText: "",
    phone: "",
    licenseNo: "",
    gender: "",
    dobInput: "",
    isActive: true,
  };
}

export default function StaffAccountsPage({ items, departments, onCreate, onUpdate, onDelete }) {
  const [selectedType, setSelectedType] = useState("DOCTOR");
  const [form, setForm] = useState(createEmptyForm("DOCTOR"));
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const countsByType = useMemo(
    () =>
      STAFF_TYPE_OPTIONS.reduce((acc, item) => {
        acc[item.value] = items.filter((staff) => staff.staffType === item.value).length;
        return acc;
      }, {}),
    [items]
  );

  const filteredItems = useMemo(() => items.filter((item) => item.staffType === selectedType), [items, selectedType]);

  const previewStaffCode = useMemo(() => {
    if (editingId && form.staffCode) return form.staffCode;
    return buildNextStaffCodePreview(items, form.staffType);
  }, [editingId, form.staffCode, form.staffType, items]);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    const payload = {
      ...form,
      staffCode: form.staffCode || previewStaffCode,
    };

    try {
      if (editingId) {
        const result = await onUpdate(editingId, payload);
        const resolvedCode = result?.item?.staffCode || payload.staffCode;
        setMessage(`Đã cập nhật hồ sơ ${resolvedCode || getStaffTypeLabel(payload.staffType)}.`);
      } else {
        const result = await onCreate(payload);
        const account = result?.account;
        const createdCode = result?.item?.staffCode || payload.staffCode;
        setMessage(
          account
            ? `Đã tạo ${createdCode} với tài khoản ${account.username} / ${account.password}.`
            : "Tạo nhân sự thành công."
        );
      }

      setEditingId("");
      setForm(createEmptyForm(selectedType));
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu nhân sự thất bại");
    }
  }

  function openCreateForm() {
    setEditingId("");
    setMessage("");
    setError("");
    setForm(createEmptyForm(selectedType));
    setFormOpen(true);
  }

  function startEdit(item) {
    setEditingId(item._id);
    setSelectedType(item.staffType || "DOCTOR");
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
    setForm(createEmptyForm(selectedType));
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
        kicker="Account Center"
        title="Tài khoản nhân sự"
        description="Lọc danh sách theo từng loại nhân sự, theo dõi nhanh số lượng từng nhóm và chỉ mở biểu mẫu tạo tài khoản khi thực sự cần thao tác."
        actions={[
          <label key="filter" className="account-inline-field">
            <span>StaffType hiển thị</span>
            <select
              value={selectedType}
              onChange={(event) => {
                const nextType = event.target.value;
                setSelectedType(nextType);
                if (!editingId) {
                  setForm((prev) => ({ ...prev, staffType: nextType }));
                }
              }}
            >
              {STAFF_TYPE_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>,
          <button key="new" className="btn primary" type="button" onClick={() => (formOpen ? resetComposer() : openCreateForm())}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo tài khoản"}
          </button>,
        ]}
        stats={STAFF_TYPE_OPTIONS.map((item) => ({
          label: item.label,
          value: countsByType[item.value] || 0,
        }))}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Đang hiển thị</div>
              <div className="admin-aside-value">{getStaffTypeLabel(selectedType)}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Mã nhân sự tiếp theo</div>
              <div className="admin-aside-value">{previewStaffCode}</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Tài khoản mặc định</div>
              <div className="admin-aside-value">{getStaffTypeAccountHint(form.staffType)} / trùng username</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu nhân sự">
          <details className="admin-collapsible" open={formOpen} onToggle={(event) => setFormOpen(event.currentTarget.open)}>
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
                    <input value={previewStaffCode} readOnly />
                  </div>
                  <div>
                    <label>Loại nhân sự</label>
                    <select
                      value={form.staffType}
                      onChange={(event) => {
                        const nextType = event.target.value;
                        setSelectedType(nextType);
                        setForm((prev) => ({ ...prev, staffType: nextType }));
                      }}
                    >
                      {STAFF_TYPE_OPTIONS.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Khoa/phòng</label>
                    <select value={form.departmentId} onChange={(event) => setForm((prev) => ({ ...prev, departmentId: event.target.value }))}>
                      <option value="">Chọn khoa/phòng</option>
                      {departments.map((department) => (
                        <option key={department._id} value={department._id}>
                          {department.departmentCode ? `${department.departmentCode} - ${department.name}` : department.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Họ tên</label>
                    <input value={form.fullName} onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))} />
                  </div>
                  <div>
                    <label>Điện thoại</label>
                    <input value={form.phone} onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))} />
                  </div>
                  <div>
                    <label>Chuyên môn</label>
                    <input
                      value={form.specialtiesText}
                      onChange={(event) => setForm((prev) => ({ ...prev, specialtiesText: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label>Số chứng chỉ</label>
                    <input value={form.licenseNo} onChange={(event) => setForm((prev) => ({ ...prev, licenseNo: event.target.value }))} />
                  </div>
                  <div>
                    <label>Giới tính</label>
                    <select value={form.gender} onChange={(event) => setForm((prev) => ({ ...prev, gender: event.target.value }))}>
                      <option value="">Chọn giới tính</option>
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label>Ngày sinh</label>
                    <input type="date" value={form.dobInput} onChange={(event) => setForm((prev) => ({ ...prev, dobInput: event.target.value }))} />
                  </div>
                </div>

                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(event) => setForm((prev) => ({ ...prev, isActive: event.target.checked }))}
                  />
                  Kích hoạt
                </label>

                <div className="admin-form-hint">
                  Mã nhân sự được tạo tự động theo loại nhân sự. Tài khoản mặc định vẫn theo dạng{" "}
                  <strong>{getStaffTypeAccountHint(form.staffType)}</strong> và mật khẩu trùng username.
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary" type="submit">
                    {editingId ? "Cập nhật" : "Tạo mới"}
                  </button>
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
        <Card title={`Danh sách ${getStaffTypeLabel(selectedType)}`}>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!filteredItems.length ? (
            <div className="admin-empty-state">Chưa có nhân sự thuộc nhóm {getStaffTypeLabel(selectedType).toLowerCase()}.</div>
          ) : (
            <div>
              {filteredItems.map((item) => (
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
