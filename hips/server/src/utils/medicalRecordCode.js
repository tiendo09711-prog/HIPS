const { MedicalRecord } = require("../models/MedicalRecord");
const { findNextCodeSequence, padNumber } = require("./entityCodes");

function normalizeMedicalRecordCode(value) {
  return String(value || "").trim().toUpperCase();
}

function getPatientCodeBody(patientCode) {
  return String(patientCode || "").trim().toUpperCase().replace(/^PT/, "");
}

async function generateMedicalRecordCode({ tenantId, patientId, patientCode }) {
  const patientCodeBody = getPatientCodeBody(patientCode);
  if (!tenantId || !patientId || !patientCodeBody) {
    throw new Error("tenantId, patientId, and patientCode are required to generate medicalRecordCode");
  }

  const prefix = `MR${patientCodeBody}`;
  const nextSequence = await findNextCodeSequence({
    Model: MedicalRecord,
    tenantId,
    fieldName: "medicalRecordCode",
    prefix,
    padLength: 3,
    extraFilter: { patientId },
  });

  return `${prefix}${padNumber(nextSequence, 3)}`;
}

module.exports = {
  generateMedicalRecordCode,
  getPatientCodeBody,
  normalizeMedicalRecordCode,
};
