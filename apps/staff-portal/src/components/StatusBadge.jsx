import React from "react";

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];
  if (["PAID", "FINAL", "VERIFIED", "DONE", "CONFIRMED", "OPEN", "FINISHED", "CHECKED_IN", "DISPENSED"].includes(normalized)) cls.push("badge-success");
  if (["PENDING", "IN_PROGRESS", "DRAFT", "ORDERED", "COLLECTED", "PROCESSING", "RESULT_ENTERED", "ISSUED", "APPROVED", "NOT_DISPENSED", "PARTIALLY_DISPENSED"].includes(normalized)) cls.push("badge-warn");
  if (["FAILED", "CANCELLED", "NO_SHOW", "BLOCKED", "CLOSED"].includes(normalized)) cls.push("badge-danger");
  return <span className={cls.join(" ")}>{value || "-"}</span>;
}
