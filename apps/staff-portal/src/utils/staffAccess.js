export function normalizeStaffType(value) {
  return String(value || "DOCTOR").trim().toUpperCase();
}

const LABEL_BY_TYPE = {
  DOCTOR: "Bac sy",
  NURSE: "Dieu duong tiep don",
  CASHIER: "Thu ngan",
  PHARMACIST: "Duoc sy",
};

export function getStaffCapabilities(profile) {
  const staffType = normalizeStaffType(profile?.staffType);
  const apiPermissions = profile?.permissions || {};

  return {
    staffType,
    label: LABEL_BY_TYPE[staffType] || profile?.staffLabel || "Staff",
    isDoctor: staffType === "DOCTOR",
    isNurse: staffType === "NURSE",
    isCashier: staffType === "CASHIER",
    isPharmacist: staffType === "PHARMACIST",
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
    canManageDrugInventory: apiPermissions.canManageDrugInventory ?? false,
    canAccessPrescriptions: apiPermissions.canAccessPrescriptions ?? false,
    canFinalizeVisit: apiPermissions.canFinalizeVisit ?? false,
    canManagePayments: apiPermissions.canManagePayments ?? false,
  };
}

export function getVisibleNavItems(profile) {
  const caps = getStaffCapabilities(profile);
  const items = [{ to: "/", label: "Tong quan" }];

  if (caps.canViewAssignedAppointments) {
    items.push({ to: "/schedules", label: "Lich lam viec" });
    items.push({ to: "/appointments", label: caps.isNurse ? "Tiep don" : "Kham benh" });
  }

  if (caps.canTakeIntake || caps.canEditDiagnosis) {
    items.push({ to: "/records", label: caps.isNurse ? "Tien kham" : "Benh an" });
  }

  if (caps.canManageLabs) {
    items.push({ to: "/labs", label: "Xet nghiem" });
  }

  if (caps.canAccessPrescriptions) {
    items.push({ to: "/prescriptions", label: "Don thuoc" });
  }

  if (caps.canManageDrugInventory) {
    items.push({ to: "/inventory", label: "Kho thuoc" });
    items.push({ to: "/revenue", label: "Doanh thu" });
  }

  if (caps.canManagePayments) {
    items.push({ to: "/payments", label: "Thu ngan" });
  }

  return items;
}
