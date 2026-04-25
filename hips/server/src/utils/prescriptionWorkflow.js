const CLINICAL_PRESCRIPTION_STATUS = Object.freeze({
  DRAFT: "DRAFT",
  SENT_TO_PHARMACY: "SENT_TO_PHARMACY",
  CANCELLED_BY_DOCTOR: "CANCELLED_BY_DOCTOR",
});

const PHARMACY_FULFILLMENT_STATUS = Object.freeze({
  PENDING_PHARMACY: "PENDING_PHARMACY",
  PHARMACY_REVIEWING: "PHARMACY_REVIEWING",
  READY_TO_DISPENSE: "READY_TO_DISPENSE",
  PARTIALLY_DISPENSED: "PARTIALLY_DISPENSED",
  DISPENSED: "DISPENSED",
  NOT_PURCHASED: "NOT_PURCHASED",
  VOIDED_BY_PHARMACY: "VOIDED_BY_PHARMACY",
});

function getClinicalPrescriptionStatus(item = {}) {
  const direct = String(item.clinicalStatus || "").trim().toUpperCase();
  if (CLINICAL_PRESCRIPTION_STATUS[direct]) return direct;

  const legacy = String(item.status || "").trim().toUpperCase();
  if (legacy === "CANCELLED" || legacy === CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR) {
    return CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR;
  }
  if (legacy === "DRAFT") {
    return CLINICAL_PRESCRIPTION_STATUS.DRAFT;
  }
  return CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY;
}

function getPharmacyFulfillmentStatus(item = {}) {
  const direct = String(item.pharmacyFulfillmentStatus || "").trim().toUpperCase();
  if (PHARMACY_FULFILLMENT_STATUS[direct]) return direct;

  const legacy = String(item.dispensingStatus || "").trim().toUpperCase();
  switch (legacy) {
    case "DISPENSED":
      return PHARMACY_FULFILLMENT_STATUS.DISPENSED;
    case "PARTIALLY_DISPENSED":
      return PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED;
    case "CANCELLED":
      return PHARMACY_FULFILLMENT_STATUS.VOIDED_BY_PHARMACY;
    case "NOT_PURCHASED":
      return PHARMACY_FULFILLMENT_STATUS.NOT_PURCHASED;
    default:
      return PHARMACY_FULFILLMENT_STATUS.PENDING_PHARMACY;
  }
}

function toLegacyPrescriptionStatus(item = {}) {
  const clinicalStatus = getClinicalPrescriptionStatus(item);
  if (clinicalStatus === CLINICAL_PRESCRIPTION_STATUS.DRAFT) return "DRAFT";
  if (clinicalStatus === CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR) return "CANCELLED";
  return "APPROVED";
}

function toLegacyDispensingStatus(item = {}) {
  const pharmacyStatus = getPharmacyFulfillmentStatus(item);
  switch (pharmacyStatus) {
    case PHARMACY_FULFILLMENT_STATUS.DISPENSED:
      return "DISPENSED";
    case PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED:
      return "PARTIALLY_DISPENSED";
    case PHARMACY_FULFILLMENT_STATUS.NOT_PURCHASED:
      return "NOT_PURCHASED";
    case PHARMACY_FULFILLMENT_STATUS.VOIDED_BY_PHARMACY:
      return "CANCELLED";
    default:
      return "NOT_DISPENSED";
  }
}

function isClinicalEditableByDoctor(item = {}) {
  return getClinicalPrescriptionStatus(item) === CLINICAL_PRESCRIPTION_STATUS.DRAFT &&
    getPharmacyFulfillmentStatus(item) === PHARMACY_FULFILLMENT_STATUS.PENDING_PHARMACY;
}

function isPharmacyFinalStatus(status) {
  return [
    PHARMACY_FULFILLMENT_STATUS.DISPENSED,
    PHARMACY_FULFILLMENT_STATUS.NOT_PURCHASED,
    PHARMACY_FULFILLMENT_STATUS.VOIDED_BY_PHARMACY,
  ].includes(String(status || "").trim().toUpperCase());
}

module.exports = {
  CLINICAL_PRESCRIPTION_STATUS,
  PHARMACY_FULFILLMENT_STATUS,
  getClinicalPrescriptionStatus,
  getPharmacyFulfillmentStatus,
  toLegacyPrescriptionStatus,
  toLegacyDispensingStatus,
  isClinicalEditableByDoctor,
  isPharmacyFinalStatus,
};
