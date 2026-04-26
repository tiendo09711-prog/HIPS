import React from "react";

const LABELS = {
  PAID: "Đã thanh toán",
  FINAL: "Hoàn tất",
  VERIFIED: "Đã phát hành",
  DONE: "Đã hoàn tất",
  CONFIRMED: "Đã xác nhận",
  OPEN: "Đang mở",
  FINISHED: "Hoàn thành",
  CHECKED_IN: "Đã check-in",
  DISPENSED: "Đã cấp phát",
  PENDING: "Chờ xử lý",
  IN_PROGRESS: "Đang xử lý",
  DRAFT: "Bản nháp",
  ORDERED: "Đã chỉ định",
  COLLECTED: "Đã thu mẫu",
  PROCESSING: "Đang xử lý mẫu",
  RESULT_ENTERED: "Đã nhập kết quả",
  ISSUED: "Đã kê đơn",
  APPROVED: "Đã duyệt",
  NOT_DISPENSED: "Chưa cấp phát",
  PARTIALLY_DISPENSED: "Cấp phát một phần",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  NO_SHOW: "Vắng mặt",
  BLOCKED: "Tạm khóa",
  CLOSED: "Đã đóng",
  SENT_TO_PHARMACY: "Đã gửi nhà thuốc",
  CANCELLED_BY_DOCTOR: "Bác sĩ đã hủy",
  PENDING_PHARMACY: "Chờ dược sĩ",
  PHARMACY_REVIEWING: "Đang rà soát",
  READY_TO_DISPENSE: "Sẵn sàng cấp phát",
  NOT_PURCHASED: "Không mua",
  VOIDED_BY_PHARMACY: "Vô hiệu bởi nhà thuốc",
};

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];

  if (["PAID", "FINAL", "VERIFIED", "DONE", "CONFIRMED", "OPEN", "FINISHED", "CHECKED_IN", "DISPENSED"].includes(normalized)) {
    cls.push("badge-success");
  }
  if (["PENDING", "IN_PROGRESS", "DRAFT", "ORDERED", "COLLECTED", "PROCESSING", "RESULT_ENTERED", "ISSUED", "APPROVED", "NOT_DISPENSED", "PARTIALLY_DISPENSED", "SENT_TO_PHARMACY", "PENDING_PHARMACY", "PHARMACY_REVIEWING", "READY_TO_DISPENSE"].includes(normalized)) {
    cls.push("badge-warn");
  }
  if (["FAILED", "CANCELLED", "NO_SHOW", "BLOCKED", "CLOSED", "CANCELLED_BY_DOCTOR", "NOT_PURCHASED", "VOIDED_BY_PHARMACY"].includes(normalized)) {
    cls.push("badge-danger");
  }

  return <span className={cls.join(" ")}>{LABELS[normalized] || value || "-"}</span>;
}
