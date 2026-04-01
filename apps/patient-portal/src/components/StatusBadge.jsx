import React from "react";

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];
  if (["PAID", "SETTLED", "REFUNDED", "FINAL", "VERIFIED", "DONE", "CONFIRMED", "DISPENSED"].includes(normalized)) cls.push("badge-success");
  if (["PENDING", "UNPAID", "PARTIALLY_PAID", "PARTIALLY_REFUNDED", "DEPOSIT_DUE", "DEPOSIT_PAID", "BALANCE_DUE", "REFUND_PENDING", "IN_PROGRESS", "ORDERED", "COLLECTED", "PROCESSING", "RESULT_ENTERED", "ISSUED", "APPROVED", "NOT_DISPENSED", "PARTIALLY_DISPENSED", "DRAFT", "PARTIAL", "SKIPPED"].includes(normalized)) cls.push("badge-warn");
  if (["FAILED", "CANCELLED", "BLOCKED", "VOID"].includes(normalized)) cls.push("badge-danger");
  return <span className={cls.join(" ")}>{value || "-"}</span>;
}
