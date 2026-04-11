import React from "react";

const STATUS_LABELS = {
  SUCCESS: "Thành công",
  SYNCED: "Đã đồng bộ",
  READY: "Sẵn sàng",
  FINAL: "Đã chốt",
  OK: "Ổn định",
  GENERATED: "Đã tạo",
  SENT: "Đã gửi",
  LOW: "Mức thấp",
  MEDIUM: "Mức trung bình",
  HIGH: "Mức cao",
  PENDING: "Đang chờ",
  DRAFT: "Nháp",
  FAILED: "Thất bại",
  ERROR: "Lỗi",
};

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];

  if (["SUCCESS", "SYNCED", "READY", "FINAL", "OK", "GENERATED", "SENT", "LOW"].includes(normalized)) {
    cls.push("badge-success");
  }

  if (["PENDING", "DRAFT", "MEDIUM"].includes(normalized)) {
    cls.push("badge-warn");
  }

  if (["FAILED", "ERROR", "HIGH"].includes(normalized)) {
    cls.push("badge-danger");
  }

  return <span className={cls.join(" ")}>{STATUS_LABELS[normalized] || value || "-"}</span>;
}
