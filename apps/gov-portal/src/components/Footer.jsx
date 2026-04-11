import React from "react";

export default function Footer({ tenant }) {
  const hospitalName = tenant?.name || "HIPS";

  return (
    <footer className="container footer">
      <div>© {new Date().getFullYear()} {hospitalName} - Gov Portal</div>
      <div className="muted">Khung gov/reporting portal tối giản, bám đúng backend server dùng chung</div>
    </footer>
  );
}
