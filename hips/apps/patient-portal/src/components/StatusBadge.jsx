import React from "react";

const STATUS_LABELS = {
  PAID: "Đã thanh toán",
  SETTLED: "Đã tất toán",
  REFUNDED: "Đã hoàn tiền",
  FINAL: "Hoàn tất",
  VERIFIED: "Đã xác nhận",
  DONE: "Hoàn thành",
  CONFIRMED: "Đã xác nhận",
  DISPENSED: "Đã cấp phát",
  PENDING: "Đang chờ",
  UNPAID: "Chưa thanh toán",
  PARTIALLY_PAID: "Thanh toán một phần",
  PARTIALLY_REFUNDED: "Hoàn tiền một phần",
  DEPOSIT_DUE: "Chờ tạm ứng",
  DEPOSIT_PAID: "Đã tạm ứng",
  BALANCE_DUE: "Chờ thanh toán còn lại",
  REFUND_PENDING: "Chờ hoàn tiền",
  IN_PROGRESS: "Đang xử lý",
  ORDERED: "Đã chỉ định",
  COLLECTED: "Đã lấy mẫu",
  PROCESSING: "Đang thực hiện",
  RESULT_ENTERED: "Đã nhập kết quả",
  ISSUED: "Đã phát hành",
  APPROVED: "Đã duyệt",
  NOT_DISPENSED: "Chưa cấp phát",
  PARTIALLY_DISPENSED: "Cấp phát một phần",
  DRAFT: "Nháp",
  PARTIAL: "Một phần",
  SKIPPED: "Đã bỏ qua",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  BLOCKED: "Tạm khóa",
  VOID: "Không còn hiệu lực",
  SENT: "Đã gửi",
};

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];
  if (["PAID", "SETTLED", "REFUNDED", "FINAL", "VERIFIED", "DONE", "CONFIRMED", "DISPENSED", "SENT"].includes(normalized)) cls.push("badge-success");
  if (["PENDING", "UNPAID", "PARTIALLY_PAID", "PARTIALLY_REFUNDED", "DEPOSIT_DUE", "DEPOSIT_PAID", "BALANCE_DUE", "REFUND_PENDING", "IN_PROGRESS", "ORDERED", "COLLECTED", "PROCESSING", "RESULT_ENTERED", "ISSUED", "APPROVED", "NOT_DISPENSED", "PARTIALLY_DISPENSED", "DRAFT", "PARTIAL", "SKIPPED"].includes(normalized)) cls.push("badge-warn");
  if (["FAILED", "CANCELLED", "BLOCKED", "VOID"].includes(normalized)) cls.push("badge-danger");
  return <span className={cls.join(" ")}>{STATUS_LABELS[normalized] || value || "-"}</span>;
}
