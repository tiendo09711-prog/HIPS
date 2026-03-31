const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { HttpError } = require("../utils/httpError");
const { User } = require("../models/User");
const { normalizePhone, isValidPhone } = require("../utils/phone");
const { linkPatientUserToExistingProfile } = require("./patientProfile.service");

function looksLikeBcryptHash(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
}

function makeSyntheticPatientEmail(phone) {
  return `${phone}@patient.hips.local`;
}

function isStrongPassword(password) {
  return /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(String(password || ""));
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      tenantId: String(user.tenantId),
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

async function loginWithPassword(emailOrUsername, password) {
  const rawInput = String(emailOrUsername || "").trim();
  const normalizedInput = rawInput.toLowerCase();
  const normalizedPhone = normalizePhone(rawInput);

  const usernameCandidates = [rawInput, normalizedInput];
  if (normalizedPhone.length >= 9) {
    usernameCandidates.push(normalizedPhone);
  }

  const query = rawInput.includes("@")
    ? { email: normalizedInput }
    : {
        $or: [
          ...usernameCandidates.map((username) => ({ username })),
          { email: normalizedInput },
        ],
      };

  const user = await User.findOne(query);
  if (!user) throw new HttpError(401, "Invalid credentials");

  let ok = false;

  if (looksLikeBcryptHash(user.passwordHash)) {
    ok = await bcrypt.compare(password, user.passwordHash);
  } else {
    ok = String(password) === String(user.passwordHash || "");
  }

  if (!ok) throw new HttpError(401, "Invalid credentials");
  if (user.status !== "ACTIVE") throw new HttpError(403, "User is not active");

  user.lastLoginAt = new Date();
  await user.save();

  return {
    accessToken: signAccessToken(user),
    user: {
      id: String(user._id),
      tenantId: String(user.tenantId),
      email: user.email,
      username: user.username,
      role: user.role,
    },
  };
}

async function registerPatientAccount({ tenantId, fullName, phone, password }) {
  if (!tenantId) {
    throw new HttpError(400, "tenantId missing");
  }

  const normalizedPhone = normalizePhone(phone);
  if (!isValidPhone(normalizedPhone)) {
    throw new HttpError(400, "Phone number is invalid");
  }

  if (!isStrongPassword(password)) {
    throw new HttpError(400, "Password must be at least 8 characters and include letters and numbers");
  }

  const syntheticEmail = makeSyntheticPatientEmail(normalizedPhone);
  const existingUser = await User.findOne({
    $or: [{ username: normalizedPhone }, { email: syntheticEmail }],
  }).lean();

  if (existingUser) {
    throw new HttpError(409, "Phone number is already registered");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    tenantId,
    email: syntheticEmail,
    username: normalizedPhone,
    passwordHash,
    role: "PATIENT",
    status: "ACTIVE",
  });

  const resolvedFullName = String(fullName || "").trim() || `Benh nhan ${normalizedPhone.slice(-4)}`;

  try {
    await linkPatientUserToExistingProfile({
      tenantId,
      userId: user._id,
      fullName: resolvedFullName,
      phone: normalizedPhone,
      email: syntheticEmail,
    });
  } catch (error) {
    await User.deleteOne({ _id: user._id, tenantId });
    throw error;
  }

  return {
    user: {
      id: String(user._id),
      tenantId: String(user.tenantId),
      email: user.email,
      username: user.username,
      role: user.role,
    },
  };
}

module.exports = {
  loginWithPassword,
  registerPatientAccount,
  signAccessToken,
  normalizePhone,
  makeSyntheticPatientEmail,
};
