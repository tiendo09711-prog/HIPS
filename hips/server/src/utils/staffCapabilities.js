const STAFF_TYPE = Object.freeze({
  DOCTOR: "DOCTOR",
  NURSE: "NURSE",
  CASHIER: "CASHIER",
  PHARMACIST: "PHARMACIST",
});

const STAFF_CAPABILITY_MATRIX = Object.freeze({
  [STAFF_TYPE.DOCTOR]: {
    label: "Bác Sĩ",
    canViewAssignedAppointments: true,
    canTakeIntake: true,
    canEditDiagnosis: true,
    canFinalizeVisit: true,
    canPrescribe: true,
    canApprovePrescriptions: false,
    canDispensePrescriptions: false,
    canManageDrugInventory: false,
    canManagePayments: false,
    canOrderLabs: true,
    canCollectLabs: true,
    canProcessLabs: true,
    canEnterLabResults: true,
    canFinalizeLabResults: true,
    canVerifyLabResults: true,
  },
  [STAFF_TYPE.NURSE]: {
    label: "Điều Dưỡng Tiếp Đón",
    canViewAssignedAppointments: true,
    canTakeIntake: true,
    canEditDiagnosis: false,
    canFinalizeVisit: false,
    canPrescribe: false,
    canApprovePrescriptions: false,
    canDispensePrescriptions: false,
    canManageDrugInventory: false,
    canManagePayments: false,
    canOrderLabs: false,
    canCollectLabs: false,
    canProcessLabs: false,
    canEnterLabResults: false,
    canFinalizeLabResults: false,
    canVerifyLabResults: false,
  },
  [STAFF_TYPE.CASHIER]: {
    label: "Thu Ngân",
    canViewAssignedAppointments: false,
    canTakeIntake: false,
    canEditDiagnosis: false,
    canFinalizeVisit: false,
    canPrescribe: false,
    canApprovePrescriptions: false,
    canDispensePrescriptions: false,
    canManageDrugInventory: false,
    canManagePayments: true,
    canOrderLabs: false,
    canCollectLabs: false,
    canProcessLabs: false,
    canEnterLabResults: false,
    canFinalizeLabResults: false,
    canVerifyLabResults: false,
  },
  [STAFF_TYPE.PHARMACIST]: {
    label: "DÆ°á»£c SÄ©",
    canViewAssignedAppointments: false,
    canTakeIntake: false,
    canEditDiagnosis: false,
    canFinalizeVisit: false,
    canPrescribe: false,
    canApprovePrescriptions: true,
    canDispensePrescriptions: true,
    canManageDrugInventory: true,
    canManagePayments: false,
    canOrderLabs: false,
    canCollectLabs: false,
    canProcessLabs: false,
    canEnterLabResults: false,
    canFinalizeLabResults: false,
    canVerifyLabResults: false,
  },
});

function normalizeStaffType(value) {
  const normalized = String(value || STAFF_TYPE.DOCTOR).trim().toUpperCase();
  return STAFF_CAPABILITY_MATRIX[normalized] ? normalized : STAFF_TYPE.DOCTOR;
}

function getStaffCapabilities(staffType) {
  const normalized = normalizeStaffType(staffType);
  const caps = STAFF_CAPABILITY_MATRIX[normalized];

  return {
    staffType: normalized,
    ...caps,
    canManageLabs:
      caps.canOrderLabs ||
      caps.canCollectLabs ||
      caps.canProcessLabs ||
      caps.canEnterLabResults ||
      caps.canFinalizeLabResults ||
      caps.canVerifyLabResults,
    canAccessPrescriptions:
      caps.canPrescribe || caps.canApprovePrescriptions || caps.canDispensePrescriptions,
  };
}

module.exports = {
  STAFF_TYPE,
  STAFF_CAPABILITY_MATRIX,
  normalizeStaffType,
  getStaffCapabilities,
};
