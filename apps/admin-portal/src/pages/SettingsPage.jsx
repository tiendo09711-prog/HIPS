import React, { useEffect, useState } from 'react';
import Card from '../components/Card.jsx';

export default function SettingsPage({ settings, onSave }) {
  const [form, setForm] = useState(settings || {});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(settings || {});
  }, [settings]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      await onSave({
        ...form,
        appointmentCancelCutoffHours: Number(form.appointmentCancelCutoffHours || 0),
      });
      setMessage('Luu cau hinh thanh cong.');
    } catch (err) {
      setError(err.message || 'Luu cau hinh that bai');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card
      title="Cau hinh he thong"
      subtitle="Cap nhat thong tin tenant va chinh sach dat lich danh cho patient portal."
    >
      <form className="form" onSubmit={handleSubmit}>
        <div className="grid two-grid">
          <div>
            <label>Ma don vi</label>
            <input value={form.code || ''} onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))} />
          </div>
          <div>
            <label>Ten benh vien</label>
            <input value={form.name || ''} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
          </div>
          <div>
            <label>Dien thoai</label>
            <input value={form.phone || ''} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
          <div>
            <label>Cutoff huy/doi lich (gio)</label>
            <input
              type="number"
              min="0"
              value={form.appointmentCancelCutoffHours ?? 24}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  appointmentCancelCutoffHours: e.target.value,
                }))
              }
            />
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={!!form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
              />{' '}
              Hoat dong
            </label>
          </div>
        </div>

        <div>
          <label>Dia chi</label>
          <textarea
            rows="3"
            value={form.address || ''}
            onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
          />
        </div>

        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}

        <button className="btn primary" disabled={saving}>
          {saving ? 'Dang luu...' : 'Luu cau hinh'}
        </button>
      </form>
    </Card>
  );
}
