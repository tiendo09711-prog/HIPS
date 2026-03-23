import React from 'react';

export default function Footer() {
  return (
    <footer className="container footer">
      <div>© {new Date().getFullYear()} HIPS — Admin Portal</div>
      <div className="muted">Khung admin tối giản, bám đúng backend server dùng chung</div>
    </footer>
  );
}
