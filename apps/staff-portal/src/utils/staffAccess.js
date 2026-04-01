export function normalizeStaffType(value) {
  return String(value || "DOCTOR").trim().toUpperCase();
}

const LABEL_BY_TYPE = {
  DOCTOR: "Bac si",
  NURSE: "Dieu duong tiep don",
  TECH: "Ky thuat vien",
  PHARMACIST: "Duoc si",
  CASHIER: "Thu ngan",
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
    { to: "/", label: "Tong quan" },
    { to: "/profile", label: "Ho so staff" },
  ];

  if (caps.canViewAssignedAppointments) {
    items.push({ to: "/schedules", label: "Lich lam viec" });
    items.push({ to: "/appointments", label: caps.isNurse ? "Tiep don" : "Kham benh" });
  }

  if (caps.canTakeIntake || caps.canEditDiagnosis) {
    items.push({ to: "/records", label: caps.isNurse ? "Tien kham" : "Benh an" });
  }

  if (caps.canManageLabs) {
    items.push({ to: "/labs", label: caps.isTechnician ? "Can lam sang" : "Xet nghiem" });
  }

  if (caps.canAccessPrescriptions) {
    items.push({ to: "/prescriptions", label: caps.isPharmacist ? "Cap phat thuoc" : "Don thuoc" });
  }

  if (caps.canManagePayments) {
    items.push({ to: "/payments", label: "Thu ngan" });
  }

  return items;
}
