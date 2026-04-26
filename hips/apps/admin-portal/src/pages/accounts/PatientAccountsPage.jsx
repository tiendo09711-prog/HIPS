import React, { useRef, useState } from "react";
import Card from "../../components/Card.jsx";
import PageHero from "../../components/PageHero.jsx";
import Reveal from "../../components/Reveal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import AccountDeletionCard from "./AccountDeletionCard.jsx";

const emptyPasswordForm = { password: "", confirmPassword: "" };

export default function PatientAccountsPage({ items, onUpdate, onDelete }) {
  const deleteCardRef = useRef(null);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
      setMessage(`Đã cập nhật mật khẩu cho ${selectedAccount.username || "tài khoản bệnh nhân"}.`);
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
      const deletedUsername = deleteTarget.username || "bệnh nhân";
      closeDelete();
      setMessage(`Đã xóa vĩnh viễn tài khoản ${deletedUsername}.`);
    } catch (err) {
      setError(err.message || "Xóa tài khoản thất bại");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        
        title="Tài khoản bệnh nhân"
        compact
        asidePanel={false}
        aside={
          <div className="staff-hero-stat">
            <div className="staff-hero-stat-label">Tổng số bệnh nhân</div>
            <div className="staff-hero-stat-value">{items.length}</div>
            <div className="staff-hero-stat-note">Đang có trong hệ thống</div>
          </div>
        }
      />

      {selectedAccount ? (
        <Reveal delay={80}>
          <Card
            title="Đổi mật khẩu bệnh nhân"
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
        <Reveal delay={100}>
          <div ref={deleteCardRef}>
            <AccountDeletionCard
              title="Xóa tài khoản bệnh nhân"
              subtitle={`Tài khoản ${deleteTarget.username || "-"}${deleteTarget.email ? ` - ${deleteTarget.email}` : ""}`}
              warning="Hành động này sẽ xóa cùng toàn bộ dữ liệu liên quan đến tài khoản bệnh nhân này trong database và không thể khôi phục."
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
        <Card title="Danh sách tài khoản bệnh nhân">
          {message && !selectedAccount && !deleteTarget ? <div className="success-box">{message}</div> : null}
          {error && !selectedAccount && !deleteTarget ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có tài khoản bệnh nhân nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">Patient</div>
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
                        <div className="admin-detail-value">{item.role || "PATIENT"}</div>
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



