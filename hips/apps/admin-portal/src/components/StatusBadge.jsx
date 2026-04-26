import React from "react";

const STATUS_LABELS = {
  ACTIVE: "Đang hoạt động",
  BLOCKED: "Tạm khóa",
  OPEN: "Đang mở",
  CLOSED: "Đã đóng",
  IN_PROGRESS: "Đang xử lý",
  FINISHED: "Hoàn tất",
  PAID: "Đã thanh toán",
  PARTIALLY_PAID: "Thanh toán một phần",
  UNPAID: "Chưa thanh toán",
  REFUNDED: "Đã hoàn tiền",
  PARTIALLY_REFUNDED: "Hoàn tiền một phần",
  SETTLED: "Đã tất toán",
  DEPOSIT_DUE: "Chờ đặt cọc",
  DEPOSIT_PAID: "Đã đặt cọc",
  BALANCE_DUE: "Chờ thanh toán còn lại",
  PUBLISHED: "Đã xuất bản",
  DRAFT: "Nháp",
  PENDING: "Đang chờ",
  CONFIRMED: "Đã xác nhận",
  CHECKED_IN: "Đã tiếp nhận",
  DONE: "Đã khám",
  CANCELLED: "Đã hủy",
  NO_SHOW: "Vắng mặt",
  FAILED: "Thất bại",
  ISSUED: "Đã kê đơn",
  APPROVED: "Đã duyệt",
  NOT_DISPENSED: "Chưa phát thuốc",
  PARTIALLY_DISPENSED: "Phát một phần",
  DISPENSED: "Đã phát thuốc",
  ORDERED: "Đã chỉ định",
  COLLECTED: "Đã thu mẫu",
  PROCESSING: "Đang xử lý",
  RESULT_ENTERED: "Đã nhập kết quả",
  FINAL: "Đã chốt kết quả",
  VERIFIED: "Đã phát hành",
};

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];

  if (
    [
      "ACTIVE",
      "PUBLISHED",
      "OPEN",
      "PAID",
      "CONFIRMED",
      "DONE",
      "SETTLED",
      "DISPENSED",
      "VERIFIED",
      "FINAL",
      "FINISHED",
      "APPROVED",
      "DEPOSIT_PAID",
    ].includes(normalized)
  ) {
    cls.push("badge-success");
  }

  if (
    [
      "DRAFT",
      "PENDING",
      "CHECKED_IN",
      "PARTIALLY_PAID",
      "UNPAID",
      "BALANCE_DUE",
      "DEPOSIT_DUE",
      "NOT_DISPENSED",
      "PARTIALLY_DISPENSED",
      "ORDERED",
      "COLLECTED",
      "PROCESSING",
      "RESULT_ENTERED",
      "IN_PROGRESS",
      "ISSUED",
    ].includes(normalized)
  ) {
    cls.push("badge-warn");
  }

  if (["BLOCKED", "CLOSED", "FAILED", "CANCELLED", "NO_SHOW", "REFUNDED", "PARTIALLY_REFUNDED"].includes(normalized)) {
    cls.push("badge-danger");
  }

  return <span className={cls.join(" ")}>{STATUS_LABELS[normalized] || value || "-"}</span>;
}
