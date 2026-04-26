const { PatientProfile } = require("../models/PatientProfile");
const { findNextCodeSequence, formatCodeDate, padNumber } = require("./entityCodes");

function normalizePatientCode(value) {
  return String(value || "").trim().toUpperCase();
}

async function generatePatientCode(tenantId, currentDate = new Date()) {
  const prefix = `PT${formatCodeDate(currentDate)}`;
  const nextSequence = await findNextCodeSequence({
    Model: PatientProfile,
    tenantId,
    fieldName: "patientCode",
    prefix,
    padLength: 3,
  });

  return `${prefix}${padNumber(nextSequence, 3)}`;
}

async function ensurePatientCode(profile) {
  if (!profile) return profile;
  if (normalizePatientCode(profile.patientCode)) return profile;

  profile.patientCode = await generatePatientCode(profile.tenantId);
  return profile;
}

module.exports = {
  ensurePatientCode,
  generatePatientCode,
  normalizePatientCode,
};
