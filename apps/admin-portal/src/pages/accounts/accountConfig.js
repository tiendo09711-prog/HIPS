export const STAFF_TYPE_OPTIONS = [
  { value: "DOCTOR", label: "Bac sy", accountHint: "doctor01", staffCodePrefix: "DT" },
  { value: "NURSE", label: "Dieu duong", accountHint: "nurse01", staffCodePrefix: "NE" },
  { value: "CASHIER", label: "Thu ngan", accountHint: "cashier01", staffCodePrefix: "CS" },
  { value: "PHARMACIST", label: "Duoc sy", accountHint: "pharmacist01", staffCodePrefix: "PH" },
];

export const STAFF_TYPE_CREATION_OPTIONS = STAFF_TYPE_OPTIONS;

export function getStaffTypeLabel(value) {
  return STAFF_TYPE_OPTIONS.find((item) => item.value === value)?.label || "Bac sy";
}

export function getStaffTypeAccountHint(value) {
  return STAFF_TYPE_OPTIONS.find((item) => item.value === value)?.accountHint || "doctor01";
}

export function getStaffCodePrefix(value) {
  return STAFF_TYPE_OPTIONS.find((item) => item.value === value)?.staffCodePrefix || "DT";
}

export function buildNextStaffCodePreview(items, staffType) {
  const prefix = getStaffCodePrefix(staffType);
  const typeItems = (items || []).filter((item) => item.staffType === staffType);

  const maxNumber = typeItems.reduce((currentMax, item) => {
    const match = String(item.staffCode || "").toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`));
    const currentNumber = Number(match?.[1] || 0);
    return Math.max(currentMax, currentNumber);
  }, 0);

  const nextNumber = Math.max(maxNumber, typeItems.length) + 1;
  return `${prefix}${String(nextNumber).padStart(3, "0")}`;
}
