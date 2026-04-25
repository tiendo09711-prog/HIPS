import React, { useRef, useState } from "react";
import Card from "../../components/Card.jsx";
import PageHero from "../../components/PageHero.jsx";
import Reveal from "../../components/Reveal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import AccountDeletionCard from "./AccountDeletionCard.jsx";

const emptyCreateForm = { email: "", username: "", status: "ACTIVE" };
const emptyPasswordForm = { password: "", confirmPassword: "" };

export default function GovAccountsPage({ items, onCreate, onUpdate, onDelete }) {
  const composerRef = useRef(null);
  const deleteCardRef = useRef(null);
  const [formOpen, setFormOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function resetCreateForm() {
    setCreateForm(emptyCreateForm);
    setFormOpen(false);
  }

  function openCreateForm() {
    setSelectedAccount(null);
    setDeleteTarget(null);
    setAdminPassword("");
    setMessage("");
    setError("");
    setCreateForm(emptyCreateForm);
    setFormOpen(true);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function startPasswordReset(item) {
    setDeleteTarget(null);
    setAdminPassword("");
    setSelectedAccount(item);
    setPasswordForm(emptyPasswordForm);
    setMessage("");
    setError("");
  }

  function closePasswordReset() {
    setSelectedAccount(null);
    setPasswordForm(emptyPasswordForm);
    setMessage("");
    setError("");
  }

  function startDelete(item) {
    setSelectedAccount(null);
    setPasswordForm(emptyPasswordForm);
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

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      await onCreate({
        ...createForm,
        password: createForm.username,
        role: "GOV",
      });
      setMessage(`Đã tạo tài khoản GOV ${createForm.username} với mật khẩu mặc định trùng username.`);
      resetCreateForm();
    } catch (err) {
      setError(err.message || "Tạo tài khoản GOV thất bại");
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!selectedAccount?._id) return;

    if (!passwordForm.password) {
      setError("Vui lòng nhập mật khẩu mới.");
      return;
    }

    if (passwordForm.password !== passwordForm.confirmPassword) {
      setError("Mật khẩu xác nhận chưa khớp.");
      return;
    }

    try {
      await onUpdate(selectedAccount._id, { password: passwordForm.password });
      setMessage(`Đã cập nhật mật khẩu cho ${selectedAccount.username || "tài khoản GOV"}.`);
      setPasswordForm(emptyPasswordForm);
    } catch (err) {
      setError(err.message || "Đổi mật khẩu thất bại");
    }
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
      const deletedUsername = deleteTarget.username || "GOV";
      closeDelete();
      setMessage(`Đã xóa vĩnh viễn tài khoản ${deletedUsername}.`);
    } catch (err) {
      setError(err.message || "Xóa tài khoản GOV thất bại");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        
        title="Tài khoản GOV"
        compact
        className="gov-accounts-hero"
        inlineTitleActions
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => (formOpen ? resetCreateForm() : openCreateForm())}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tao tài khoản GOV"}
          </button>,
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Tổng tài khoản GOV</div>
            <div className="staff-hero-stat-value">{items.length}</div>
          </div>
        }
      />

      {formOpen ? (
        <Reveal delay={80}>
          <div ref={composerRef}>
            <Card title="Bieu mau tài khoản GOV" actions={<span className="admin-summary-tag">Password = username</span>}>
              <form className="form" onSubmit={handleCreateSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Email</label>
                    <input
                      value={createForm.email}
                      onChange={(event) => setCreateForm((prev) => ({ ...prev, email: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label>Username</label>
                    <input
                      value={createForm.username}
                      onChange={(event) => setCreateForm((prev) => ({ ...prev, username: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label>Trạng thái</label>
                    <select
                      value={createForm.status}
                      onChange={(event) => setCreateForm((prev) => ({ ...prev, status: event.target.value }))}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="BLOCKED">BLOCKED</option>
                    </select>
                  </div>
                </div>

                <div className="admin-form-hint">
                  Tài khoản GOV moi se dung <strong>username</strong> làm mật khẩu mặc định, tương tự luồng tạo tài khoản nhân sự.
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary" type="submit">
                    Tao tài khoản GOV
                  </button>
                  <button className="btn" type="button" onClick={resetCreateForm}>
                    Huy
                  </button>
                </div>
              </form>
            </Card>
          </div>
        </Reveal>
      ) : null}

      {selectedAccount ? (
        <Reveal delay={110}>
          <Card
            title="Đổi mật khẩu GOV"
            subtitle={`Đang hỗ trợ tài khoản ${selectedAccount.username || "-"}${selectedAccount.email ? ` - ${selectedAccount.email}` : ""}`}
          >
            <form className="form" onSubmit={handlePasswordSubmit}>
              <div className="grid two-grid">
                <div>
                  <label>Mật khẩu mới</label>
                  <input
                    type="password"
                    value={passwordForm.password}
                    onChange={(event) => setPasswordForm((prev) => ({ ...prev, password: event.target.value }))}
                  />
                </div>
                <div>
                  <label>Xác nhận mật khẩu mới</label>
                  <input
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        confirmPassword: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              {message ? <div className="success-box">{message}</div> : null}
              {error ? <div className="error-box">{error}</div> : null}

              <div className="section-actions">
                <button className="btn primary" type="submit">
                  Lưu mật khẩu mới
                </button>
                <button className="btn" type="button" onClick={closePasswordReset}>
                  Đóng
                </button>
              </div>
            </form>
          </Card>
        </Reveal>
      ) : null}

      {deleteTarget ? (
        <Reveal delay={125}>
          <div ref={deleteCardRef}>
            <AccountDeletionCard
              title="Xóa tài khoản GOV"
              subtitle={`Tài khoản ${deleteTarget.username || "-"}${deleteTarget.email ? ` - ${deleteTarget.email}` : ""}`}
              warning="Hệ thống sẽ xóa cùng tài khoản GOV này và toàn bộ dữ liệu liên quan đến tài khoản đó trong database."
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
        <Card title="Danh sách tài khoản GOV">
          {message && !formOpen && !selectedAccount && !deleteTarget ? <div className="success-box">{message}</div> : null}
          {error && !formOpen && !selectedAccount && !deleteTarget ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có tài khoản GOV nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">GOV</div>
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
                        <div className="admin-detail-label">Role</div>
                        <div className="admin-detail-value">{item.role || "GOV"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Status</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Created at</div>
                        <div className="admin-detail-value">{item.createdAtText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Last login</div>
                        <div className="admin-detail-value">{item.lastLoginAtText || "-"}</div>
                      </div>
                    </div>

                    <div className="section-actions">
                      <button className="btn" type="button" onClick={() => startPasswordReset(item)}>
                        Đổi mật khẩu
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



