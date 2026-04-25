import React from "react";

const LABELS = {
  PAID: "Da thanh toan",
  FINAL: "Hoan tat",
  VERIFIED: "Da phat hanh",
  DONE: "Da hoan tat",
  CONFIRMED: "Da xac nhan",
  OPEN: "Dang mo",
  FINISHED: "Hoan thanh",
  CHECKED_IN: "Da check-in",
  DISPENSED: "Da cap phat",
  PENDING: "Cho xu ly",
  IN_PROGRESS: "Dang xu ly",
  DRAFT: "Ban nhap",
  ORDERED: "Da chi dinh",
  COLLECTED: "Da thu mau",
  PROCESSING: "Dang xu ly mau",
  RESULT_ENTERED: "Da nhap ket qua",
  ISSUED: "Da ke don",
  APPROVED: "Da duyet",
  NOT_DISPENSED: "Chua cap phat",
  PARTIALLY_DISPENSED: "Cap phat mot phan",
  FAILED: "That bai",
  CANCELLED: "Da huy",
  NO_SHOW: "Vang mat",
  BLOCKED: "Tam khoa",
  CLOSED: "Da dong",
  SENT_TO_PHARMACY: "Da gui nha thuoc",
  CANCELLED_BY_DOCTOR: "Bac sy da huy",
  PENDING_PHARMACY: "Cho duoc sy",
  PHARMACY_REVIEWING: "Dang ra soat",
  READY_TO_DISPENSE: "San sang cap phat",
  NOT_PURCHASED: "Khong mua",
  VOIDED_BY_PHARMACY: "Vo hieu boi nha thuoc",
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
