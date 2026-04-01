const { PatientProfile } = require("../models/PatientProfile");

function normalizePatientCode(value) {
  return String(value || "").trim().toUpperCase();
}

async function generatePatientCode(tenantId) {
  const prefix = "PT";
  const existing = await PatientProfile.find({
    tenantId,
    patientCode: { $regex: `^${prefix}\\d+$`, $options: "i" },
  })
    .select("patientCode")
    .lean();

  const maxNumber = existing.reduce((currentMax, item) => {
    const normalized = normalizePatientCode(item?.patientCode);
    const matched = normalized.match(/^PT(\d+)$/);
    return Math.max(currentMax, Number(matched?.[1] || 0));
  }, 0);

  return `${prefix}${String(maxNumber + 1).padStart(6, "0")}`;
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
