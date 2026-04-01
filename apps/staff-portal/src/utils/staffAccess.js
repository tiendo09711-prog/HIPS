export function normalizeStaffType(value) {
  return String(value || "DOCTOR").trim().toUpperCase();
}

const LABEL_BY_TYPE = {
  DOCTOR: "Bác sĩ",
  NURSE: "Điều dưỡng tiếp đón",
  TECH: "Kỹ thuật viên",
  PHARMACIST: "Dược sĩ",
  CASHIER: "Thu ngân",
};

export function getStaffCapabilities(profile) {
  const staffType = normalizeStaffType(profile?.staffType);
  const apiPermissions = profile?.permissions || {};

  return {
    staffType,
    label: profile?.staffLabel || LABEL_BY_TYPE[staffType] || "Staff",
    isDoctor: staffType === "DOCTOR",
    isNurse: staffType === "NURSE",
    isTechnician: staffType === "TECH",
    isPharmacist: staffType === "PHARMACIST",
    isCashier: staffType === "CASHIER",
    canViewAssignedAppointments: apiPermissions.canViewAssignedAppointments ?? true,
    canTakeIntake: apiPermissions.canTakeIntake ?? false,
    canEditDiagnosis: apiPermissions.canEditDiagnosis ?? false,
    canManageLabs: apiPermissions.canManageLabs ?? false,
    canOrderLabs: apiPermissions.canOrderLabs ?? false,
    canCollectLabs: apiPermissions.canCollectLabs ?? false,
    canProcessLabs: apiPermissions.canProcessLabs ?? false,
    canEnterLabResults: apiPermissions.canEnterLabResults ?? false,
    canFinalizeLabResults: apiPermissions.canFinalizeLabResults ?? false,
    canVerifyLabResults: apiPermissions.canVerifyLabResults ?? false,
    canPrescribe: apiPermissions.canPrescribe ?? false,
    canApprovePrescriptions: apiPermissions.canApprovePrescriptions ?? false,
    canDispensePrescriptions: apiPermissions.canDispensePrescriptions ?? false,
    canAccessPrescriptions: apiPermissions.canAccessPrescriptions ?? false,
    canFinalizeVisit: apiPermissions.canFinalizeVisit ?? false,
    canManagePayments: apiPermissions.canManagePayments ?? false,
  };
}

export function getVisibleNavItems(profile) {
  const caps = getStaffCapabilities(profile);
  const items = [
    { to: "/", label: "Tổng quan" },
    { to: "/profile", label: "Hồ sơ staff" },
  ];

  if (caps.canViewAssignedAppointments) {
    items.push({ to: "/schedules", label: "Lịch làm việc" });
    items.push({ to: "/appointments", label: caps.isNurse ? "Tiếp đón" : "Khám bệnh" });
  }

  if (caps.canTakeIntake || caps.canEditDiagnosis) {
    items.push({ to: "/records", label: caps.isNurse ? "Tiền khám" : "Bệnh án" });
  }

  if (caps.canManageLabs) {
    items.push({ to: "/labs", label: caps.isTechnician ? "Cận lâm sàng" : "Xét nghiệm" });
  }

  if (caps.canAccessPrescriptions) {
    items.push({ to: "/prescriptions", label: caps.isPharmacist ? "Cấp phát thuốc" : "Đơn thuốc" });
  }

  if (caps.canManagePayments) {
    items.push({ to: "/payments", label: "Thu ngân" });
  }

  return items;
}
