import React, { useState } from 'react';
import Card from '../components/Card.jsx';

export default function LoginPage({ onLogin }) {
  const [form, setForm] = useState({ emailOrUsername: 'gov01', password: '123456' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await onLogin(form.emailOrUsername, form.password);
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="center-shell">
      <Card title="Đăng nhập Gov Portal" subtitle="Tài khoản seed gợi ý: username gov01, password 123456">
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Email hoặc username</label>
            <input value={form.emailOrUsername} onChange={(e) => setForm((p) => ({ ...p, emailOrUsername: e.target.value }))} />
          </div>
          <div>
            <label>Mật khẩu</label>
            <input type="password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} />
          </div>
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={loading}>{loading ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
        </form>
      </Card>
    </div>
  );
}
