const { HttpError } = require("../utils/httpError");
const { normalizePhone, isValidPhone } = require("../utils/phone");
const { PatientProfile } = require("../models/PatientProfile");

const PATIENT_CODE_PREFIX = "PT";
const PATIENT_CODE_PAD = 6;

function notDeletedFilter() {
  return { isDeleted: { $ne: true } };
}

function compareProfiles(left, right) {
  const leftLinked = Boolean(left?.userId);
  const rightLinked = Boolean(right?.userId);
  if (leftLinked !== rightLinked) return leftLinked ? -1 : 1;

  const leftCreatedAt = new Date(left?.createdAt || 0).getTime();
  const rightCreatedAt = new Date(right?.createdAt || 0).getTime();
  if (leftCreatedAt !== rightCreatedAt) return leftCreatedAt - rightCreatedAt;

  return String(left?._id || "").localeCompare(String(right?._id || ""));
}

function sanitizeProfileText(value) {
  return String(value || "").trim();
}

async function listPatientProfilesByPhone({ tenantId, phone }) {
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone) return [];

  const items = await PatientProfile.find({
    tenantId,
    phone: normalizedPhone,
    ...notDeletedFilter(),
  });

  return items.sort(compareProfiles);
}

function pickCanonicalPatientProfile(items) {
  if (!Array.isArray(items) || !items.length) return null;
  return [...items].sort(compareProfiles)[0] || null;
}

async function generatePatientCode(tenantId) {
  let nextNumber = await PatientProfile.countDocuments({ tenantId });

  for (let attempt = 0; attempt < 50; attempt += 1) {
    nextNumber += 1;
    const patientCode = `${PATIENT_CODE_PREFIX}${String(nextNumber).padStart(PATIENT_CODE_PAD, "0")}`;
    const exists = await PatientProfile.findOne({ tenantId, patientCode }).select("_id").lean();
    if (!exists) return patientCode;
  }

  throw new HttpError(500, "Unable to generate patientCode");
}

async function ensurePatientCodeForProfile(profile) {
  if (!profile) {
    throw new HttpError(500, "Patient profile is required");
  }

  if (profile.patientCode) return profile;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    profile.patientCode = await generatePatientCode(profile.tenantId);

    try {
      await profile.save({ validateBeforeSave: false });
      return profile;
    } catch (error) {
      if (error?.code !== 11000 || !String(error.message || "").includes("patientCode")) {
        throw error;
      }
    }
  }

  throw new HttpError(500, "Unable to persist patientCode");
}

async function createPatientProfile({
  tenantId,
  userId = null,
  fullName,
  phone,
  email = "",
  isActive = true,
}) {
  const normalizedPhone = normalizePhone(phone);
  if (!isValidPhone(normalizedPhone)) {
    throw new HttpError(400, "Phone number is invalid");
  }

  const payload = {
    tenantId,
    userId,
    fullName: sanitizeProfileText(fullName) || `Benh nhan ${normalizedPhone.slice(-4)}`,
    phone: normalizedPhone,
    email: sanitizeProfileText(email),
    isActive: Boolean(isActive),
  };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await PatientProfile.create({
        ...payload,
        patientCode: await generatePatientCode(tenantId),
      });
    } catch (error) {
      if (error?.code !== 11000 || !String(error.message || "").includes("patientCode")) {
        throw error;
      }
    }
  }

  throw new HttpError(500, "Unable to create patient profile");
}

async function findOrCreatePatientProfileByPhone({
  tenantId,
  fullName,
  phone,
  email = "",
}) {
  const normalizedPhone = normalizePhone(phone);
  if (!isValidPhone(normalizedPhone)) {
    throw new HttpError(400, "Phone number is invalid");
  }

  const profiles = await listPatientProfilesByPhone({ tenantId, phone: normalizedPhone });
  const profile = pickCanonicalPatientProfile(profiles);

  if (profile) {
    let changed = false;

    if (!profile.patientCode) {
      await ensurePatientCodeForProfile(profile);
    }

    const nextFullName = sanitizeProfileText(fullName);
    const nextEmail = sanitizeProfileText(email);

    if (!sanitizeProfileText(profile.fullName) && nextFullName) {
      profile.fullName = nextFullName;
      changed = true;
    }

    if (!sanitizeProfileText(profile.email) && nextEmail) {
      profile.email = nextEmail;
      changed = true;
    }

    if (changed) {
      await profile.save();
    }

    return profile;
  }

  return createPatientProfile({
    tenantId,
    userId: null,
    fullName,
    phone: normalizedPhone,
    email,
    isActive: true,
  });
}

async function linkPatientUserToExistingProfile({
  tenantId,
  userId,
  fullName,
  phone,
  email = "",
}) {
  const normalizedPhone = normalizePhone(phone);
  if (!isValidPhone(normalizedPhone)) {
    throw new HttpError(400, "Phone number is invalid");
  }

  const profiles = await listPatientProfilesByPhone({ tenantId, phone: normalizedPhone });
  const linkedProfile = profiles.find(
    (item) => item.userId && String(item.userId) !== String(userId)
  );

  if (linkedProfile) {
    throw new HttpError(409, "Phone number is already linked to another account");
  }

  const profile = pickCanonicalPatientProfile(profiles);
  if (profile) {
    if (!profile.patientCode) {
      await ensurePatientCodeForProfile(profile);
    }

    profile.userId = userId;
    profile.phone = normalizedPhone;
    profile.isActive = true;

    if (!sanitizeProfileText(profile.fullName)) {
      profile.fullName = sanitizeProfileText(fullName) || `Benh nhan ${normalizedPhone.slice(-4)}`;
    }

    if (!sanitizeProfileText(profile.email)) {
      profile.email = sanitizeProfileText(email);
    }

    await profile.save();
    return profile;
  }

  return createPatientProfile({
    tenantId,
    userId,
    fullName,
    phone: normalizedPhone,
    email,
    isActive: true,
  });
}

module.exports = {
  generatePatientCode,
  ensurePatientCodeForProfile,
  listPatientProfilesByPhone,
  pickCanonicalPatientProfile,
  findOrCreatePatientProfileByPhone,
  linkPatientUserToExistingProfile,
};
