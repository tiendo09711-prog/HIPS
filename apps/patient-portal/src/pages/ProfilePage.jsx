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
      setMessage("Cap nhat ho so thanh cong.");
    } catch (err) {
      setError(err.message || "Cap nhat that bai");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Ho so ca nhan" subtitle="Benh nhan co the tu cap nhat thong tin lien he, BHYT va giay to hanh chinh">
      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Ho va ten</label>
            <input value={form.fullName || ""} onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))} />
          </div>
          <div>
            <label>Gioi tinh</label>
            <select value={form.gender || ""} onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}>
              <option value="">Chon gioi tinh</option>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nu</option>
              <option value="OTHER">Khac</option>
            </select>
          </div>
          <div>
            <label>Ngay sinh</label>
            <input type="date" value={form.dobInput || ""} onChange={(e) => setForm((prev) => ({ ...prev, dobInput: e.target.value }))} />
          </div>
          <div>
            <label>So dien thoai</label>
            <input value={form.phone || ""} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div>
            <label>Email</label>
            <input value={form.email || ""} onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))} />
          </div>
          <div>
            <label>So CCCD / so giay to</label>
            <input value={form.identityNo || ""} onChange={(e) => setForm((prev) => ({ ...prev, identityNo: e.target.value }))} />
          </div>
        </div>

        <div>
          <label>Dia chi</label>
          <textarea rows="3" value={form.address || ""} onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))} />
        </div>

        <div className="grid two-grid">
          <div>
            <label>Giay to xac minh</label>
            <input
              value={form.identityDocument || ""}
              onChange={(e) => setForm((prev) => ({ ...prev, identityDocument: e.target.value }))}
              placeholder="VD: CCCD gan chip, ho chieu, giay khai sinh"
            />
          </div>
          <div>
            <label>Doi tuong BHYT</label>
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
            <label>So the BHYT</label>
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
            <label>Noi dang ky ban dau</label>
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
            <label>Muc huong</label>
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
            <label>Giay chuyen tuyen</label>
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
            <label>Nguoi lien he khan cap</label>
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
            <label>SDT khan cap</label>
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
          <label>Quan he</label>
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
          {saving ? "Dang luu..." : "Luu ho so"}
        </button>
      </form>
    </Card>
  );
}
