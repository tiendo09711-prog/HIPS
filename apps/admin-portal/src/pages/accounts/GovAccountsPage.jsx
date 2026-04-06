import React, { useState } from "react";
import Card from "../../components/Card.jsx";
import PageHero from "../../components/PageHero.jsx";
import Reveal from "../../components/Reveal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

const emptyCreateForm = { email: "", username: "", status: "ACTIVE" };
const emptyPasswordForm = { password: "", confirmPassword: "" };

export default function GovAccountsPage({ items, onCreate, onUpdate }) {
  const [formOpen, setFormOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function resetCreateForm() {
    setCreateForm(emptyCreateForm);
    setFormOpen(false);
  }

  function startPasswordReset(item) {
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

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Account Center"
        title="Tài khoản GOV"
        description="Nhóm GOV dùng chung bố cục quản trị tài khoản, có thể tạo tài khoản mới và vẫn hỗ trợ đổi mật khẩu trực tiếp khi cần."
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => setFormOpen((prev) => !prev)}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo tài khoản GOV"}
          </button>,
        ]}
        stats={[{ label: "Số lượng tài khoản GOV", value: items.length }]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Mật khẩu mặc định</div>
              <div className="admin-aside-value">Trùng với username khi tạo mới</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Thao tác nhanh</div>
              <div className="admin-aside-value">Tạo tài khoản hoặc đổi mật khẩu trực tiếp</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu tài khoản GOV">
          <details className="admin-collapsible" open={formOpen} onToggle={(event) => setFormOpen(event.currentTarget.open)}>
            <summary className="admin-collapsible-summary">
              <div className="admin-collapsible-main">
                <div className="admin-collapsible-eyebrow">Composer</div>
                <div className="admin-collapsible-title">Tạo tài khoản GOV mới</div>
              </div>
              <div className="admin-collapsible-side">
                <span className="admin-summary-tag">Password = username</span>
              </div>
            </summary>

            <div className="admin-collapsible-content">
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
                  Tài khoản GOV mới sẽ dùng <strong>username</strong> làm mật khẩu mặc định, tương tự luồng tạo tài khoản nhân sự.
                </div>

                {message && formOpen ? <div className="success-box">{message}</div> : null}
                {error && formOpen ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary" type="submit">
                    Tạo tài khoản GOV
                  </button>
                  <button className="btn" type="button" onClick={resetCreateForm}>
                    Hủy
                  </button>
                </div>
              </form>
            </div>
          </details>
        </Card>
      </Reveal>

      {selectedAccount ? (
        <Reveal delay={110}>
          <Card
            title="Đổi mật khẩu GOV"
            subtitle={`Đang hỗ trợ tài khoản ${selectedAccount.username || "-"}${selectedAccount.email ? ` • ${selectedAccount.email}` : ""}`}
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

      <Reveal delay={140}>
        <Card title="Danh sách tài khoản GOV">
          {message && !formOpen && !selectedAccount ? <div className="success-box">{message}</div> : null}
          {error && !formOpen && !selectedAccount ? <div className="error-box">{error}</div> : null}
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
                        <div className="admin-detail-label">Vai trò</div>
                        <div className="admin-detail-value">{item.role || "GOV"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tạo lúc</div>
                        <div className="admin-detail-value">{item.createdAtText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Đăng nhập cuối</div>
                        <div className="admin-detail-value">{item.lastLoginAtText || "-"}</div>
                      </div>
                    </div>

                    <div className="section-actions">
                      <button className="btn" type="button" onClick={() => startPasswordReset(item)}>
                        Đổi mật khẩu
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
