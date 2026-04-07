import React from "react";

const STATUS_LABELS = {
  ACTIVE: "Đang hoạt động",
  BLOCKED: "Tạm khóa",
  OPEN: "Đang mở",
  CLOSED: "Đã đóng",
  PAID: "Đã thanh toán",
  PUBLISHED: "Đã xuất bản",
  DRAFT: "Nháp",
  PENDING: "Đang chờ",
  CONFIRMED: "Đã xác nhận",
  CHECKED_IN: "Đã tiếp nhận",
  DONE: "Đã khám",
  CANCELLED: "Đã hủy",
  NO_SHOW: "Vắng mặt",
  FAILED: "Thất bại",
};

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];
  if (["ACTIVE", "PUBLISHED", "OPEN", "PAID", "CONFIRMED", "DONE"].includes(normalized)) cls.push("badge-success");
  if (["DRAFT", "PENDING", "CHECKED_IN"].includes(normalized)) cls.push("badge-warn");
  if (["BLOCKED", "CLOSED", "FAILED", "CANCELLED", "NO_SHOW"].includes(normalized)) cls.push("badge-danger");
  return <span className={cls.join(" ")}>{STATUS_LABELS[normalized] || value || "-"}</span>;
}
