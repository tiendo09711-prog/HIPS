import React from "react";

export default function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="row" style={{ marginTop: 12, justifyContent: "flex-start" }}>
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Trang trước</button>
      <span className="badge">Trang {page}/{totalPages}</span>
      <button className="btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Trang sau</button>
    </div>
  );
}
