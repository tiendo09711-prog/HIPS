export function normalizeStaffType(value) {
  return String(value || "").trim().toUpperCase();
}

export function getStaffCapabilities(profile) {
  const staffType = normalizeStaffType(profile?.staffType);
  const apiPermissions = profile?.permissions || {};

  return {
    staffType,
    label: staffType === "DOCTOR" ? "Bác sĩ" : staffType === "NURSE" ? "Điều dưỡng" : staffType || "Nhân viên y tế",
    isDoctor: staffType === "DOCTOR",
    isNurse: staffType === "NURSE",
    canTakeIntake: apiPermissions.canTakeIntake ?? ["DOCTOR", "NURSE"].includes(staffType),
    canEditDiagnosis: apiPermissions.canEditDiagnosis ?? staffType === "DOCTOR",
    canManageLabs: apiPermissions.canManageLabs ?? ["DOCTOR", "NURSE", "TECH"].includes(staffType),
    canPrescribe: apiPermissions.canPrescribe ?? staffType === "DOCTOR",
    canFinalizeVisit: apiPermissions.canFinalizeVisit ?? staffType === "DOCTOR",
  };
}

export function getVisibleNavItems(profile) {
  const caps = getStaffCapabilities(profile);
  const items = [
    { to: "/", label: "Tổng quan" },
    { to: "/profile", label: "Hồ sơ staff" },
    { to: "/schedules", label: "Lịch làm việc" },
    { to: "/appointments", label: caps.isDoctor ? "Khám bệnh" : "Tiếp nhận" },
  ];

  if (caps.canTakeIntake) {
    items.push({ to: "/records", label: caps.isDoctor ? "Bệnh án & chẩn đoán" : "Tiền khám & dấu hiệu sinh tồn" });
  }

  if (caps.canManageLabs) {
    items.push({ to: "/labs", label: caps.isDoctor ? "Xét nghiệm" : "Nhập chỉ số/xét nghiệm" });
  }

  if (caps.canPrescribe) {
    items.push({ to: "/prescriptions", label: "Kê đơn thuốc" });
  }

  return items;
}
