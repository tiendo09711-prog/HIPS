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
      setMessage(`Da tao tai khoan GOV ${createForm.username} voi mat khau mac dinh trung username.`);
      resetCreateForm();
    } catch (err) {
      setError(err.message || "Tao tai khoan GOV that bai");
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!selectedAccount?._id) return;

    if (!passwordForm.password) {
      setError("Vui long nhap mat khau moi.");
      return;
    }

    if (passwordForm.password !== passwordForm.confirmPassword) {
      setError("Mat khau xac nhan chua khop.");
      return;
    }

    try {
      await onUpdate(selectedAccount._id, { password: passwordForm.password });
      setMessage(`Da cap nhat mat khau cho ${selectedAccount.username || "tai khoan GOV"}.`);
      setPasswordForm(emptyPasswordForm);
    } catch (err) {
      setError(err.message || "Doi mat khau that bai");
    }
  }

  async function handleDeleteSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!deleteTarget?._id) return;

    if (!adminPassword) {
      setError("Vui long nhap mat khau admin de xac nhan xoa.");
      return;
    }

    try {
      setIsDeleting(true);
      await onDelete(deleteTarget._id, adminPassword);
      const deletedUsername = deleteTarget.username || "GOV";
      closeDelete();
      setMessage(`Da xoa vinh vien tai khoan ${deletedUsername}.`);
    } catch (err) {
      setError(err.message || "Xoa tai khoan GOV that bai");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Account Center"
        title="Tai khoan GOV"
        compact
        className="gov-accounts-hero"
        inlineTitleActions
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => (formOpen ? resetCreateForm() : openCreateForm())}>
            {formOpen ? "Thu gon bieu mau" : "Tao tai khoan GOV"}
          </button>,
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Tong tai khoan GOV</div>
            <div className="staff-hero-stat-value">{items.length}</div>
          </div>
        }
      />

      {formOpen ? (
        <Reveal delay={80}>
          <div ref={composerRef}>
            <Card title="Bieu mau tai khoan GOV" actions={<span className="admin-summary-tag">Password = username</span>}>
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
                    <label>Trang thai</label>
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
                  Tai khoan GOV moi se dung <strong>username</strong> lam mat khau mac dinh, tuong tu luong tao tai khoan nhan su.
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary" type="submit">
                    Tao tai khoan GOV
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
            title="Doi mat khau GOV"
            subtitle={`Dang ho tro tai khoan ${selectedAccount.username || "-"}${selectedAccount.email ? ` - ${selectedAccount.email}` : ""}`}
          >
            <form className="form" onSubmit={handlePasswordSubmit}>
              <div className="grid two-grid">
                <div>
                  <label>Mat khau moi</label>
                  <input
                    type="password"
                    value={passwordForm.password}
                    onChange={(event) => setPasswordForm((prev) => ({ ...prev, password: event.target.value }))}
                  />
                </div>
                <div>
                  <label>Xac nhan mat khau moi</label>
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
                  Luu mat khau moi
                </button>
                <button className="btn" type="button" onClick={closePasswordReset}>
                  Dong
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
              title="Xoa tai khoan GOV"
              subtitle={`Tai khoan ${deleteTarget.username || "-"}${deleteTarget.email ? ` - ${deleteTarget.email}` : ""}`}
              warning="He thong se xoa cung tai khoan GOV nay va toan bo du lieu lien quan den tai khoan do trong database."
              adminPassword={adminPassword}
              error={error}
              submitting={isDeleting}
              confirmLabel="Xoa vinh vien"
              onPasswordChange={setAdminPassword}
              onCancel={closeDelete}
              onSubmit={handleDeleteSubmit}
            />
          </div>
        </Reveal>
      ) : null}

      <Reveal delay={140}>
        <Card title="Danh sach tai khoan GOV">
          {message && !formOpen && !selectedAccount && !deleteTarget ? <div className="success-box">{message}</div> : null}
          {error && !formOpen && !selectedAccount && !deleteTarget ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chua co tai khoan GOV nao.</div>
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
                        <span>Dang nhap cuoi: {item.lastLoginAtText || "-"}</span>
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
                        Doi mat khau
                      </button>
                      <button className="btn" type="button" onClick={() => startDelete(item)}>
                        Xoa tai khoan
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
