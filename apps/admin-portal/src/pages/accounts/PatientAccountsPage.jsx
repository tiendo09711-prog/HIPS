import React, { useState } from "react";
import Card from "../../components/Card.jsx";
import PageHero from "../../components/PageHero.jsx";
import Reveal from "../../components/Reveal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

const emptyPasswordForm = { password: "", confirmPassword: "" };

export default function PatientAccountsPage({ items, onUpdate }) {
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Account Center"
        title="Tài khoản bệnh nhân"
        description="Danh sách tài khoản bệnh nhân được giữ nguyên bố cục cũ, nhưng chỉ hỗ trợ đổi mật khẩu khi cần hỗ trợ đăng nhập."
        stats={[{ label: "Số lượng bệnh nhân", value: items.length }]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Tạo tài khoản</div>
              <div className="admin-aside-value">Không áp dụng tại màn hình này</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Thao tác cho phép</div>
              <div className="admin-aside-value">Chỉ đổi mật khẩu để hỗ trợ bệnh nhân quên tài khoản</div>
            </div>
          </div>
        }
      />

      {selectedAccount ? (
        <Reveal delay={80}>
          <Card
            title="Đổi mật khẩu bệnh nhân"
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
        <Card title="Danh sách tài khoản bệnh nhân">
          {message && !selectedAccount ? <div className="success-box">{message}</div> : null}
          {error && !selectedAccount ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có tài khoản bệnh nhân nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">Bệnh nhân</div>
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
                        <div className="admin-detail-value">{item.role || "PATIENT"}</div>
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
