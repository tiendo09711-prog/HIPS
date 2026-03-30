export function normalizeStaffType(value) {
  void value;
  return "DOCTOR";
}

export function getStaffCapabilities(profile) {
  void profile;

  return {
    staffType: "DOCTOR",
    label: "Bác sĩ",
    isDoctor: true,
    isNurse: false,
    canTakeIntake: true,
    canEditDiagnosis: true,
    canManageLabs: true,
    canPrescribe: true,
    canFinalizeVisit: true,
  };
}

export function getVisibleNavItems(profile) {
  void profile;

  return [
    { to: "/", label: "Tổng quan" },
    { to: "/profile", label: "Hồ sơ staff" },
    { to: "/schedules", label: "Lịch làm việc" },
    { to: "/appointments", label: "Khám bệnh" },
    { to: "/records", label: "Bệnh án & chẩn đoán" },
    { to: "/labs", label: "Xét nghiệm" },
    { to: "/prescriptions", label: "Kê đơn thuốc" },
  ];
}
