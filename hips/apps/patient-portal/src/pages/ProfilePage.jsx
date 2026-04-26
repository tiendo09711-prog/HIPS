import React, { useEffect, useState } from "react";
import Card from "../components/Card.jsx";

export default function ProfilePage({ profile, onSave }) {
  const [form, setForm] = useState(profile || {});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(profile || {});
  }, [profile]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await onSave(form);
      setMessage("Cập nhật hồ sơ thành công.");
    } catch (err) {
      setError(err.message || "Cập nhật thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Hồ sơ cá nhân" subtitle="Bệnh nhân có thể tự cập nhật thông tin liên hệ, BHYT và giấy tờ hành chính">
      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Họ và tên</label>
            <input value={form.fullName || ""} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} />
          </div>
          <div>
            <label>Giới tính</label>
            <select value={form.gender || ""} onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}>
              <option value="">Chọn giới tính</option>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
              <option value="OTHER">Khác</option>
            </select>
          </div>
          <div>
            <label>Ngày sinh</label>
            <input type="date" value={form.dobInput || ""} onChange={(e) => setForm((prev) => ({ ...prev, dobInput: e.target.value }))} />
          </div>
          <div>
            <label>Số điện thoại</label>
            <input value={form.phone || ""} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div>
            <label>Email</label>
            <input value={form.email || ""} onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))} />
          </div>
          <div>
            <label>Số CCCD / số giấy tờ</label>
            <input value={form.identityNo || ""} onChange={(e) => setForm((prev) => ({ ...prev, identityNo: e.target.value }))} />
          </div>
        </div>

        <div>
          <label>Địa chỉ</label>
          <textarea rows="3" value={form.address || ""} onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))} />
        </div>

        <div className="grid two-grid">
          <div>
            <label>Giấy tờ xác minh</label>
            <input
              value={form.identityDocument || ""}
              onChange={(e) => setForm((prev) => ({ ...prev, identityDocument: e.target.value }))}
              placeholder="VD: CCCD gắn chip, hộ chiếu, giấy khai sinh"
            />
          </div>
          <div>
            <label>Đối tượng BHYT</label>
            <input
              value={form.healthInsurance?.insuranceObject || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  healthInsurance: { ...(prev.healthInsurance || {}), insuranceObject: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label>Số thẻ BHYT</label>
            <input
              value={form.healthInsurance?.cardNumber || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  healthInsurance: { ...(prev.healthInsurance || {}), cardNumber: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label>Nơi đăng ký ban đầu</label>
            <input
              value={form.healthInsurance?.initialRegistrationPlace || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  healthInsurance: { ...(prev.healthInsurance || {}), initialRegistrationPlace: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label>Mức hưởng</label>
            <input
              value={form.healthInsurance?.benefitLevel || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  healthInsurance: { ...(prev.healthInsurance || {}), benefitLevel: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label>Giấy chuyển tuyến</label>
            <input
              value={form.healthInsurance?.referralPaper || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  healthInsurance: { ...(prev.healthInsurance || {}), referralPaper: e.target.value },
                }))
              }
            />
          </div>
        </div>

        <div className="grid two-grid">
          <div>
            <label>Người liên hệ khẩn cấp</label>
            <input
              value={form.emergencyContact?.name || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  emergencyContact: { ...(prev.emergencyContact || {}), name: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label>SĐT khẩn cấp</label>
            <input
              value={form.emergencyContact?.phone || ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  emergencyContact: { ...(prev.emergencyContact || {}), phone: e.target.value },
                }))
              }
            />
          </div>
        </div>
        <div>
          <label>Quan hệ</label>
          <input
            value={form.emergencyContact?.relation || ""}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                emergencyContact: { ...(prev.emergencyContact || {}), relation: e.target.value },
              }))
            }
          />
        </div>

        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}
        <button className="btn primary" disabled={saving}>
          {saving ? "Đang lưu..." : "Lưu hồ sơ"}
        </button>
      </form>
    </Card>
  );
}
