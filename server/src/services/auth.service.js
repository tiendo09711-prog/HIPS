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

function normalizeIdentityNo(value) {
  return String(value || "").trim().replace(/\s+/g, "");
}

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildCurrentResidence(input = {}) {
  const provinceCode = String(input?.provinceCode || "").trim();
  const provinceName = String(input?.provinceName || "").trim();
  const wardCode = String(input?.wardCode || "").trim();
  const wardName = String(input?.wardName || "").trim();
  const houseNumber = String(input?.houseNumber || "").trim();
  const fullText = [houseNumber, wardName, provinceName].filter(Boolean).join(", ");

  return {
    provinceCode,
    provinceName,
    wardCode,
    wardName,
    houseNumber,
    fullText,
  };
}

function normalizeOptionalDate(value) {
  if (value === undefined || value === null || value === "") return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, "dob is invalid");
  }

  return date;
}

function isUsernameFormatValid(value) {
  return /^[a-z0-9](?:[a-z0-9._-]{2,30}[a-z0-9])?$/.test(value);
}

async function findPatientUserByUsername(username) {
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername) return null;

  return User.findOne({
    username: { $regex: `^${escapeRegex(normalizedUsername)}$`, $options: "i" },
  }).lean();
}

async function findPatientUserByIdentityNo(identityNo, tenantId = "") {
  const normalizedIdentityNo = normalizeIdentityNo(identityNo);
  if (!normalizedIdentityNo) return null;

  const profile = await PatientProfile.findOne({
    ...(tenantId ? { tenantId } : {}),
    identityNo: normalizedIdentityNo,
    userId: { $ne: null },
    isDeleted: { $ne: true },
  })
    .select("userId")
    .lean();

  if (!profile?.userId) return null;

  return User.findOne({
    _id: profile.userId,
    role: "PATIENT",
  });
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

function normalizeAllowedRoles(allowedRoles = []) {
  return Array.isArray(allowedRoles)
    ? allowedRoles.map((role) => String(role || "").trim().toUpperCase()).filter(Boolean)
    : [];
}

async function loginWithPassword(identifier, password, tenantId = "", options = {}) {
  const allowedRoles = normalizeAllowedRoles(options.allowedRoles);
  const disallowedRoleMessage = String(options.disallowedRoleMessage || "").trim();
  const invalidRoleMessage = String(options.invalidRoleMessage || "").trim();
  const rawInput = String(identifier || "").trim();
  const normalizedInput = rawInput.toLowerCase();
  const normalizedPhone = normalizePhone(rawInput);
  const normalizedIdentityNo = normalizeIdentityNo(rawInput);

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

  let user = await User.findOne(query);
  if (!user && normalizedIdentityNo) {
    user = await findPatientUserByIdentityNo(normalizedIdentityNo, tenantId);
  }
  if (!user) throw new HttpError(401, "Invalid credentials");

  let ok = false;
  if (looksLikeBcryptHash(user.passwordHash)) {
    ok = await bcrypt.compare(password, user.passwordHash);
  } else {
    ok = String(password) === String(user.passwordHash || "");
  }

  if (!ok) throw new HttpError(401, "Invalid credentials");
  if (user.status !== "ACTIVE") throw new HttpError(403, "User is not active");
  if (allowedRoles.length > 0 && !allowedRoles.includes(String(user.role || "").trim().toUpperCase())) {
    if (disallowedRoleMessage && String(user.role || "").trim().toUpperCase() === "PATIENT") {
      throw new HttpError(403, disallowedRoleMessage);
    }

    throw new HttpError(403, invalidRoleMessage || "User role is not allowed for this portal");
  }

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
  gender = "",
  dob = null,
  currentResidence = null,
  otpVerificationId = "",
  autoLogin = false,
  password,
}) {
  const normalizedFullName = String(fullName || "").trim();
  const normalizedPhone = normalizePhone(phone);
  const normalizedEmail = normalizeEmail(email);
  const normalizedIdentityNo = normalizeIdentityNo(identityNo);
  const normalizedUsername = normalizeUsername(username);
  const normalizedPassword = String(password || "");
  const normalizedGender = String(gender || "").trim().toUpperCase();
  const normalizedDob = normalizeOptionalDate(dob);
  const normalizedCurrentResidence = buildCurrentResidence(currentResidence);
  const normalizedProfileFields = normalizeProfileFields({
    address,
    identityNo: normalizedIdentityNo,
    identityDocument,
    healthInsurance,
  });

  if (!tenantId) throw new HttpError(400, "tenantId is required");
  if (!normalizedFullName) throw new HttpError(400, "fullName is required");
  if (!normalizedPhone) throw new HttpError(400, "phone is required");
  if (!normalizedEmail) throw new HttpError(400, "email is required");
  if (!normalizedUsername) throw new HttpError(400, "username is required");
  if (!isUsernameFormatValid(normalizedUsername)) {
    throw new HttpError(400, "username must be 4-32 chars and use a-z, 0-9, dot, underscore or dash");
  }
  if (!normalizedProfileFields.address) throw new HttpError(400, "address is required");
  if (!normalizedProfileFields.identityNo) throw new HttpError(400, "identityNo is required");
  if (!normalizedProfileFields.healthInsurance.cardNumber) {
    throw new HttpError(400, "healthInsurance.cardNumber is required");
  }
  if (!normalizedGender) throw new HttpError(400, "gender is required");
  if (!normalizedDob) throw new HttpError(400, "dob is required");
  if (!normalizedCurrentResidence.provinceCode || !normalizedCurrentResidence.wardCode || !normalizedCurrentResidence.houseNumber) {
    throw new HttpError(400, "currentResidence is required");
  }
  if (!otpVerificationId) throw new HttpError(400, "otpVerificationId is required");
  if (normalizedPassword.length < 6) {
    throw new HttpError(400, "password must contain at least 6 characters");
  }

  const emailExists = await User.findOne({ email: normalizedEmail }).lean();
  if (emailExists) {
    throw new HttpError(409, "Email already exists");
  }

  const usernameExists = await findPatientUserByUsername(normalizedUsername);
  if (usernameExists) {
    throw new HttpError(409, "Ten dang nhap da ton tai");
  }

  const matchedProfiles = await PatientProfile.find({
    tenantId,
    isDeleted: { $ne: true },
    $or: [
      { phone: normalizedPhone },
      { identityNo: normalizedIdentityNo },
    ],
  });

  if (matchedProfiles.length > 1) {
    const distinctProfileIds = new Set(matchedProfiles.map((item) => String(item._id)));
    if (distinctProfileIds.size > 1) {
      throw new HttpError(409, "So dien thoai hoac CCCD da duoc su dung boi ho so khac");
    }
  }

  const existingProfile = matchedProfiles[0] || null;

  const duplicateIdentityProfile = await PatientProfile.findOne({
    tenantId,
    identityNo: normalizedIdentityNo,
    isDeleted: { $ne: true },
  });
  if (duplicateIdentityProfile && String(duplicateIdentityProfile._id) !== String(existingProfile?._id || "")) {
    throw new HttpError(409, "CCCD da ton tai trong he thong");
  }

  const linkedPatientUser = existingProfile?.userId
    ? await User.findOne({
        _id: existingProfile.userId,
        tenantId,
        role: "PATIENT",
      }).lean()
    : null;

  if (linkedPatientUser) {
    throw new HttpError(409, "Thong tin nay da co tai khoan");
  }

  await consumeVerifiedPhoneOtp({
    tenantId,
    verificationId: otpVerificationId,
    phone: normalizedPhone,
    purpose: "PATIENT_REGISTER",
  });

  const passwordHash = await bcrypt.hash(normalizedPassword, 10);

  const user = await User.create({
    tenantId,
    email: normalizedEmail,
    username: normalizedUsername,
    passwordHash,
    role: "PATIENT",
    status: "ACTIVE",
  });

  try {
    if (existingProfile) {
      existingProfile.userId = user._id;
      existingProfile.fullName = normalizedFullName || existingProfile.fullName;
      existingProfile.email = normalizedEmail || existingProfile.email;
      existingProfile.phone = normalizedPhone || existingProfile.phone;
      existingProfile.gender = normalizedGender || existingProfile.gender;
      existingProfile.dob = normalizedDob || existingProfile.dob;
      existingProfile.currentResidence = normalizedCurrentResidence;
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
          gender: normalizedGender,
          dob: normalizedDob,
          currentResidence: normalizedCurrentResidence,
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

  if (autoLogin) {
    return createLoginResult(user);
  }

  return {
    user: serializeUser(user),
  };
}

async function checkPatientUsernameAvailability(username) {
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername) {
    throw new HttpError(400, "username is required");
  }

  if (!isUsernameFormatValid(normalizedUsername)) {
    return {
      available: false,
      normalizedUsername,
      message: "Ten dang nhap chi duoc dung 4-32 ky tu gom chu thuong, so, dau cham, gach duoi hoac gach ngang",
    };
  }

  const existingUser = await findPatientUserByUsername(normalizedUsername);

  return {
    available: !existingUser,
    normalizedUsername,
    message: existingUser ? "Ten dang nhap da ton tai" : "Ten dang nhap co the su dung",
  };
}

async function checkPatientRegistrationAvailability({
  tenantId,
  email = "",
  phone = "",
  identityNo = "",
  username = "",
}) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);
  const normalizedIdentityNo = normalizeIdentityNo(identityNo);
  const normalizedUsername = normalizeUsername(username);

  if (!tenantId) throw new HttpError(400, "tenantId is required");
  if (!normalizedEmail && !normalizedPhone && !normalizedIdentityNo && !normalizedUsername) {
    throw new HttpError(400, "at least one registration field is required");
  }

  if (normalizedEmail) {
    const emailExists = await User.findOne({ email: normalizedEmail }).lean();
    if (emailExists) {
      return {
        available: false,
        field: "email",
        message: "Email da ton tai",
      };
    }
  }

  if (normalizedUsername) {
    if (!isUsernameFormatValid(normalizedUsername)) {
      return {
        available: false,
        field: "username",
        message: "Ten dang nhap chi duoc dung 4-32 ky tu gom chu thuong, so, dau cham, gach duoi hoac gach ngang",
      };
    }

    const usernameExists = await findPatientUserByUsername(normalizedUsername);
    if (usernameExists) {
      return {
        available: false,
        field: "username",
        message: "Ten dang nhap da ton tai",
      };
    }
  }

  const profileOrConditions = [];
  if (normalizedPhone) profileOrConditions.push({ phone: normalizedPhone });
  if (normalizedIdentityNo) profileOrConditions.push({ identityNo: normalizedIdentityNo });

  if (profileOrConditions.length > 0) {
    const matchedProfiles = await PatientProfile.find({
      tenantId,
      isDeleted: { $ne: true },
      $or: profileOrConditions,
    })
      .select("_id userId phone identityNo")
      .lean();

    if (matchedProfiles.length > 1) {
      const distinctProfileIds = new Set(matchedProfiles.map((item) => String(item._id)));
      if (distinctProfileIds.size > 1) {
        return {
          available: false,
          field: normalizedPhone && normalizedIdentityNo ? "phone" : normalizedIdentityNo ? "identityNo" : "phone",
          message: "So dien thoai hoac CCCD da duoc su dung boi ho so khac",
        };
      }
    }

    const existingProfile = matchedProfiles[0] || null;

    if (existingProfile?.userId) {
      const linkedPatientUser = await User.findOne({
        _id: existingProfile.userId,
        tenantId,
        role: "PATIENT",
      }).lean();

      if (linkedPatientUser) {
        return {
          available: false,
          field: normalizedPhone && existingProfile.phone === normalizedPhone ? "phone" : "identityNo",
          message:
            normalizedPhone && normalizedIdentityNo
              ? "So dien thoai hoac CCCD da co tai khoan benh nhan"
              : normalizedPhone && existingProfile.phone === normalizedPhone
                ? "So dien thoai da co tai khoan benh nhan"
                : "CCCD da co tai khoan benh nhan",
        };
      }
    }
  }

  return {
    available: true,
    field: null,
    message: "Thong tin dang ky co the su dung",
  };
}

async function resetPatientPassword({
  tenantId,
  phone,
  identityNo,
  password,
}) {
  const normalizedPhone = normalizePhone(phone);
  const normalizedIdentityNo = normalizeIdentityNo(identityNo);
  const normalizedPassword = String(password || "");

  if (!tenantId) throw new HttpError(400, "tenantId is required");
  if (!normalizedPhone) throw new HttpError(400, "phone is required");
  if (!normalizedIdentityNo) throw new HttpError(400, "identityNo is required");
  if (normalizedPassword.length < 6) {
    throw new HttpError(400, "password must contain at least 6 characters");
  }

  const profile = await PatientProfile.findOne({
    tenantId,
    phone: normalizedPhone,
    identityNo: normalizedIdentityNo,
    userId: { $ne: null },
    isDeleted: { $ne: true },
  }).lean();

  if (!profile?.userId) {
    throw new HttpError(404, "Khong tim thay tai khoan phu hop");
  }

  const user = await User.findOne({
    _id: profile.userId,
    tenantId,
    role: "PATIENT",
  });

  if (!user) {
    throw new HttpError(404, "Khong tim thay tai khoan phu hop");
  }

  user.passwordHash = await bcrypt.hash(normalizedPassword, 10);
  await user.save();

  return {
    success: true,
    user: serializeUser(user),
  };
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
  checkPatientRegistrationAvailability,
  checkPatientUsernameAvailability,
  consumeVerifiedPhoneOtp,
  loginWithPassword,
  registerPatient,
  requestPhoneOtp,
  resetPatientPassword,
  serializeUser,
  signAccessToken,
  verifyPhoneOtp,
};
