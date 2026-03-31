import React from "react";

export default function StatusBadge({ value }) {
  const normalized = String(value || "").toUpperCase();
  const cls = ["badge"];
  if (["PAID", "FINAL", "ISSUED", "DONE", "CONFIRMED"].includes(normalized)) cls.push("badge-success");
  if (["PENDING", "IN_PROGRESS"].includes(normalized)) cls.push("badge-warn");
  if (["FAILED", "CANCELLED", "NO_SHOW", "BLOCKED"].includes(normalized)) cls.push("badge-danger");
  return <span className={cls.join(" ")}>{value || "-"}</span>;
}
