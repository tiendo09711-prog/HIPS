import React, { useMemo, useRef, useState } from "react";
import Card from "../../components/Card.jsx";
import PageHero from "../../components/PageHero.jsx";
import Reveal from "../../components/Reveal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import {
  buildNextStaffCodePreview,
  getStaffTypeAccountHint,
  getStaffTypeLabel,
  STAFF_TYPE_CREATION_OPTIONS,
  STAFF_TYPE_OPTIONS,
} from "./accountConfig.js";
import AccountDeletionCard from "./AccountDeletionCard.jsx";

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

function resolveCreatableStaffType(staffType) {
  return STAFF_TYPE_CREATION_OPTIONS.some((item) => item.value === staffType) ? staffType : "DOCTOR";
}

export default function StaffAccountsPage({ items, departments, onCreate, onUpdate, onDelete }) {
  const composerRef = useRef(null);
  const deleteCardRef = useRef(null);
  const [selectedType, setSelectedType] = useState("DOCTOR");
  const [form, setForm] = useState(createEmptyForm("DOCTOR"));
  const [editingId, setEditingId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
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
  const editableStaffTypeOptions = useMemo(() => {
    if (STAFF_TYPE_CREATION_OPTIONS.some((item) => item.value === form.staffType)) {
      return STAFF_TYPE_CREATION_OPTIONS;
    }

    const legacyOption = STAFF_TYPE_OPTIONS.find((item) => item.value === form.staffType);
    return legacyOption ? [...STAFF_TYPE_CREATION_OPTIONS, legacyOption] : STAFF_TYPE_CREATION_OPTIONS;
  }, [form.staffType]);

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
      setForm(createEmptyForm(resolveCreatableStaffType(selectedType)));
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu nhân sự thất bại");
    }
  }

  function openCreateForm() {
    setDeleteTarget(null);
    setAdminPassword("");
    setEditingId("");
    setMessage("");
    setError("");
    setForm(createEmptyForm(resolveCreatableStaffType(selectedType)));
    setFormOpen(true);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function startEdit(item) {
    setDeleteTarget(null);
    setAdminPassword("");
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
    setForm(createEmptyForm(resolveCreatableStaffType(selectedType)));
    setFormOpen(false);
  }

  function startDelete(item) {
    setEditingId("");
    setForm(createEmptyForm(selectedType));
    setFormOpen(false);
    setDeleteTarget(item);
    setAdminPassword("");
    setMessage("");
    setError("");
    requestAnimationFrame(() => {
      deleteCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function closeDelete() {
    setDeleteTarget(null);
    setAdminPassword("");
    setMessage("");
    setError("");
  }

  async function handleDeleteSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!deleteTarget?._id) return;

    if (!adminPassword) {
      setError("Vui lòng nhập mật khẩu admin để xác nhận xóa.");
      return;
    }

    try {
      setIsDeleting(true);
      await onDelete(deleteTarget._id, adminPassword);
      const deletedLabel = deleteTarget.fullName || deleteTarget.staffCode || "nhân sự";
      closeDelete();
      setMessage(`Đã xóa vĩnh viễn hồ sơ và tài khoản liên kết của ${deletedLabel}.`);
    } catch (err) {
      setError(err.message || "Xóa nhân sự thất bại");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        
        title="Tài khoản nhân sự"
        compact
        className="staff-accounts-hero"
        actions={[
          <label key="filter" className="account-inline-field">
            <span>Nhóm nhân sự hiển thị</span>
            <select
              value={selectedType}
              onChange={(event) => {
                const nextType = event.target.value;
                setSelectedType(nextType);
                if (!editingId) {
                  setForm((prev) => ({ ...prev, staffType: resolveCreatableStaffType(nextType) }));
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
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Đang hiển thị</div>
            <div className="staff-hero-stat-value">{countsByType[selectedType] || 0}</div>
            <div className="staff-hero-stat-note">
              {getStaffTypeLabel(selectedType)} - {previewStaffCode}
            </div>
          </div>
        }
      />

      {formOpen ? (
        <Reveal delay={80}>
          <div ref={composerRef}>
            <Card
              title="Biểu mẫu nhân sự"
              subtitle={editingId ? "Đang chỉnh sửa hồ sơ nhân sự" : undefined}
              actions={<span className="admin-summary-tag">{getStaffTypeLabel(form.staffType)}</span>}
            >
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
                      {editableStaffTypeOptions.map((item) => (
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
                    <label>Dien thoai</label>
                    <input value={form.phone} onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))} />
                  </div>
                  <div>
                    <label>Chuyen mon</label>
                    <input
                      value={form.specialtiesText}
                      onChange={(event) => setForm((prev) => ({ ...prev, specialtiesText: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label>So chung chi</label>
                    <input value={form.licenseNo} onChange={(event) => setForm((prev) => ({ ...prev, licenseNo: event.target.value }))} />
                  </div>
                  <div>
                    <label>Gioi tinh</label>
                    <select value={form.gender} onChange={(event) => setForm((prev) => ({ ...prev, gender: event.target.value }))}>
                      <option value="">Chọn giới tính</option>
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nu</option>
                      <option value="OTHER">Khac</option>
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
                  {editingId || formOpen ? (
                    <button type="button" className="btn" onClick={resetComposer}>
                      Huy
                    </button>
                  ) : null}
                </div>
              </form>
            </Card>
          </div>
        </Reveal>
      ) : null}

      {deleteTarget ? (
        <Reveal delay={105}>
          <div ref={deleteCardRef}>
            <AccountDeletionCard
              title="Xóa tài khoản nhân sự"
              subtitle={`${deleteTarget.staffCode || getStaffTypeLabel(deleteTarget.staffType)} - ${deleteTarget.fullName || "-"}`}
              warning="Hệ thống sẽ xóa cùng hồ sơ nhân sự, tài khoản liên kết và các dữ liệu workflow liên quan đến nhân sự này trong database."
              adminPassword={adminPassword}
              error={error}
              submitting={isDeleting}
              confirmLabel="Xóa vĩnh viễn"
              onPasswordChange={setAdminPassword}
              onCancel={closeDelete}
              onSubmit={handleDeleteSubmit}
            />
          </div>
        </Reveal>
      ) : null}

      <Reveal delay={140}>
        <Card title={`Danh sách ${getStaffTypeLabel(selectedType)}`}>
          {message && !deleteTarget ? <div className="success-box">{message}</div> : null}
          {error && !deleteTarget ? <div className="error-box">{error}</div> : null}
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
                        <div className="admin-detail-label">Dien thoai</div>
                        <div className="admin-detail-value">{item.phone || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Chuyen mon</div>
                        <div className="admin-detail-value">{item.specialtiesText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">So chung chi</div>
                        <div className="admin-detail-value">{item.licenseNo || "-"}</div>
                      </div>
                    </div>

                    <div className="section-actions">
                      <button className="btn" type="button" onClick={() => startEdit(item)}>
                        Sửa
                      </button>
                      <button className="btn" type="button" onClick={() => startDelete(item)}>
                        Xóa tài khoản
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



