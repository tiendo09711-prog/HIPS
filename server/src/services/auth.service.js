const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { HttpError } = require("../utils/httpError");
const { User } = require("../models/User");
const { PatientProfile } = require("../models/PatientProfile");
const { AuthOtp } = require("../models/AuthOtp");
const { ensurePatientCode } = require("../utils/patientCode");
const { mergeProfileFields, normalizeProfileFields } = require("../utils/patientProfilePayload");

function looksLikeBcryptHash(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizePhone(value) {
  return String(value || "").trim().replace(/\s+/g, "");
}

function buildPatientUsernameFromPhone(phone) {
  return normalizePhone(phone);
}

async function findPatientUserByPhone({ tenantId, phone }) {
  const username = buildPatientUsernameFromPhone(phone);
  if (!tenantId || !username) return null;

  return User.findOne({
    tenantId,
    username,
    role: "PATIENT",
  }).lean();
}

function serializeUser(user) {
  return {
    id: String(user._id),
    tenantId: String(user.tenantId),
    email: user.email,
    username: user.username,
    role: user.role,
  };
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

async function createLoginResult(user) {
  user.lastLoginAt = new Date();
  await user.save();

  return {
    accessToken: signAccessToken(user),
    user: serializeUser(user),
  };
}

async function loginWithPassword(emailOrUsername, password) {
  const rawInput = String(emailOrUsername || "").trim();
  const normalizedInput = rawInput.toLowerCase();
  const normalizedPhone = normalizePhone(rawInput);

  const query = rawInput.includes("@")
    ? { email: normalizedInput }
    : {
        $or: [
          { username: rawInput },
          { username: normalizedInput },
          { username: normalizedPhone },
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

  return createLoginResult(user);
}

async function registerPatient({
  tenantId,
  fullName,
  phone,
  email,
  address,
  identityNo,
  identityDocument,
  healthInsurance,
  username = "",
  password,
}) {
  const normalizedFullName = String(fullName || "").trim();
  const normalizedPhone = normalizePhone(phone);
  const normalizedEmail = normalizeEmail(email);
  const normalizedPassword = String(password || "");
  const normalizedProfileFields = normalizeProfileFields({
    address,
    identityNo,
    identityDocument,
    healthInsurance,
  });

  if (!tenantId) throw new HttpError(400, "tenantId is required");
  if (!normalizedFullName) throw new HttpError(400, "fullName is required");
  if (!normalizedPhone) throw new HttpError(400, "phone is required");
  if (!normalizedEmail) throw new HttpError(400, "email is required");
  if (!normalizedProfileFields.address) throw new HttpError(400, "address is required");
  if (!normalizedProfileFields.identityNo) throw new HttpError(400, "identityNo is required");
  if (!normalizedProfileFields.healthInsurance.cardNumber) {
    throw new HttpError(400, "healthInsurance.cardNumber is required");
  }
  if (!normalizedProfileFields.healthInsurance.initialRegistrationPlace) {
    throw new HttpError(400, "healthInsurance.initialRegistrationPlace is required");
  }
  if (normalizedPassword.length < 6) {
    throw new HttpError(400, "password must contain at least 6 characters");
  }

  const patientUsername = buildPatientUsernameFromPhone(normalizedPhone);
  if (!patientUsername) {
    throw new HttpError(400, "phone is required");
  }

  const emailExists = await User.findOne({ email: normalizedEmail }).lean();
  if (emailExists) {
    throw new HttpError(409, "Email already exists");
  }

  const existingProfile = await PatientProfile.findOne({
    tenantId,
    phone: normalizedPhone,
    isDeleted: { $ne: true },
  });

  const linkedPatientUser = existingProfile?.userId
    ? await User.findOne({
        _id: existingProfile.userId,
        tenantId,
        role: "PATIENT",
      }).lean()
    : null;

  if (linkedPatientUser) {
    throw new HttpError(409, "So dien thoai nay da co tai khoan");
  }

  const usernameExists = await findPatientUserByPhone({
    tenantId,
    phone: normalizedPhone,
  });
  if (usernameExists) {
    throw new HttpError(409, "So dien thoai nay da co tai khoan");
  }

  const passwordHash = await bcrypt.hash(normalizedPassword, 10);

  const user = await User.create({
    tenantId,
    email: normalizedEmail,
    username: patientUsername,
    passwordHash,
    role: "PATIENT",
    status: "ACTIVE",
  });

  try {
    if (existingProfile) {
      existingProfile.userId = user._id;
      existingProfile.fullName = normalizedFullName || existingProfile.fullName;
      existingProfile.email = normalizedEmail || existingProfile.email;
      existingProfile.isActive = true;
      mergeProfileFields(existingProfile, normalizedProfileFields, true);
      let savedProfile = false;

      for (let attempt = 0; attempt < 5; attempt += 1) {
        await ensurePatientCode(existingProfile);

        try {
          await existingProfile.save();
          savedProfile = true;
          break;
        } catch (error) {
          if (error?.code !== 11000 || !String(error.message || "").includes("patientCode")) {
            throw error;
          }
          existingProfile.patientCode = "";
        }
      }

      if (!savedProfile) {
        throw new HttpError(500, "Unable to persist patientCode");
      }
    } else {
      let profile = null;

      for (let attempt = 0; attempt < 5; attempt += 1) {
        profile = new PatientProfile({
          tenantId,
          userId: user._id,
          fullName: normalizedFullName,
          phone: normalizedPhone,
          email: normalizedEmail,
          ...normalizedProfileFields,
          isActive: true,
        });
        await ensurePatientCode(profile);

        try {
          await profile.save();
          break;
        } catch (error) {
          if (error?.code !== 11000 || !String(error.message || "").includes("patientCode")) {
            throw error;
          }
          profile = null;
        }
      }

      if (!profile) {
        throw new HttpError(500, "Unable to persist patientCode");
      }
    }
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  return createLoginResult(user);
}

function generateOtpCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function requestPhoneOtp({
  tenantId,
  phone,
  purpose = "PUBLIC_BOOKING",
  meta = null,
}) {
  const normalizedPhone = normalizePhone(phone);
  if (!tenantId) throw new HttpError(400, "tenantId is required");
  if (!normalizedPhone) throw new HttpError(400, "phone is required");

  await AuthOtp.updateMany(
    {
      tenantId,
      phone: normalizedPhone,
      purpose,
      status: "PENDING",
    },
    {
      $set: {
        status: "EXPIRED",
      },
    }
  );

  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  const item = await AuthOtp.create({
    tenantId,
    phone: normalizedPhone,
    purpose,
    code,
    expiresAt,
    meta,
  });

  return {
    requestId: String(item._id),
    phone: normalizedPhone,
    purpose,
    expiresAt,
    mockOtp: process.env.NODE_ENV === "production" ? undefined : code,
  };
}

async function verifyPhoneOtp({
  tenantId,
  requestId,
  phone,
  code,
  purpose = "PUBLIC_BOOKING",
}) {
  const normalizedPhone = normalizePhone(phone);
  const normalizedCode = String(code || "").trim();
  if (!requestId) throw new HttpError(400, "requestId is required");
  if (!normalizedPhone) throw new HttpError(400, "phone is required");
  if (!normalizedCode) throw new HttpError(400, "code is required");

  const item = await AuthOtp.findOne({
    _id: requestId,
    tenantId,
    phone: normalizedPhone,
    purpose,
  });

  if (!item) throw new HttpError(404, "OTP request not found");

  if (item.expiresAt && new Date(item.expiresAt).getTime() < Date.now()) {
    item.status = "EXPIRED";
    await item.save();
    throw new HttpError(410, "OTP has expired");
  }

  if (item.status === "CONSUMED") {
    throw new HttpError(409, "OTP has already been used");
  }

  if (item.code !== normalizedCode) {
    item.attempts = Number(item.attempts || 0) + 1;
    await item.save();
    throw new HttpError(400, "OTP is invalid");
  }

  if (item.status !== "VERIFIED") {
    item.status = "VERIFIED";
    item.verifiedAt = new Date();
    await item.save();
  }

  return {
    verificationId: String(item._id),
    phone: normalizedPhone,
    purpose,
    verifiedAt: item.verifiedAt,
    expiresAt: item.expiresAt,
  };
}

async function consumeVerifiedPhoneOtp({
  tenantId,
  verificationId,
  phone,
  purpose = "PUBLIC_BOOKING",
}) {
  const normalizedPhone = normalizePhone(phone);
  if (!verificationId) {
    throw new HttpError(400, "otpVerificationId is required");
  }

  const item = await AuthOtp.findOne({
    _id: verificationId,
    tenantId,
    phone: normalizedPhone,
    purpose,
  });

  if (!item) throw new HttpError(404, "Verified OTP not found");
  if (item.status === "CONSUMED") throw new HttpError(409, "OTP has already been consumed");
  if (item.status !== "VERIFIED") throw new HttpError(409, "OTP has not been verified");
  if (item.expiresAt && new Date(item.expiresAt).getTime() < Date.now()) {
    item.status = "EXPIRED";
    await item.save();
    throw new HttpError(410, "OTP has expired");
  }

  item.status = "CONSUMED";
  item.consumedAt = new Date();
  await item.save();
  return item;
}

module.exports = {
  consumeVerifiedPhoneOtp,
  loginWithPassword,
  registerPatient,
  requestPhoneOtp,
  serializeUser,
  signAccessToken,
  verifyPhoneOtp,
};
