const { HttpError } = require("../utils/httpError");

function validateLogin(body) {
  const identifier = body?.identifier ?? body?.emailOrUsername;
  const { password } = body || {};
  if (!identifier || typeof identifier !== "string") {
    throw new HttpError(400, "identifier is required");
  }
  if (!password || typeof password !== "string") {
    throw new HttpError(400, "password is required");
  }
  return { identifier: identifier.trim(), password };
}

function validateRegister(body) {
  const {
    fullName,
    phone,
    email,
    address,
    identityNo,
    username = "",
    password,
    gender = "",
    dob = "",
    currentResidence = {},
    otpVerificationId = "",
    autoLogin = false,
    healthInsurance = {},
  } = body || {};

  if (!fullName || typeof fullName !== "string") {
    throw new HttpError(400, "fullName is required");
  }
  if (!phone || typeof phone !== "string") {
    throw new HttpError(400, "phone is required");
  }
  if (!email || typeof email !== "string") {
    throw new HttpError(400, "email is required");
  }
  if (!address || typeof address !== "string") {
    throw new HttpError(400, "address is required");
  }
  if (!identityNo || typeof identityNo !== "string") {
    throw new HttpError(400, "identityNo is required");
  }
  if (!username || typeof username !== "string") {
    throw new HttpError(400, "username is required");
  }
  if (!healthInsurance?.cardNumber || typeof healthInsurance.cardNumber !== "string") {
    throw new HttpError(400, "healthInsurance.cardNumber is required");
  }
  if (!password || typeof password !== "string") {
    throw new HttpError(400, "password is required");
  }

  return {
    fullName: fullName.trim(),
    phone: phone.trim(),
    email: email.trim(),
    address: address.trim(),
    identityNo: identityNo.trim(),
    identityDocument: String(body?.identityDocument || "").trim(),
    username: String(username || "").trim(),
    gender: String(gender || "").trim(),
    dob: String(dob || "").trim(),
    currentResidence: {
      provinceCode: String(currentResidence?.provinceCode || "").trim(),
      provinceName: String(currentResidence?.provinceName || "").trim(),
      wardCode: String(currentResidence?.wardCode || "").trim(),
      wardName: String(currentResidence?.wardName || "").trim(),
      houseNumber: String(currentResidence?.houseNumber || "").trim(),
    },
    otpVerificationId: String(otpVerificationId || "").trim(),
    autoLogin: Boolean(autoLogin),
    password,
    healthInsurance: {
      insuranceObject: String(healthInsurance?.insuranceObject || "").trim(),
      cardNumber: String(healthInsurance?.cardNumber || "").trim(),
      initialRegistrationPlace: String(healthInsurance?.initialRegistrationPlace || "").trim(),
      initialRegistrationProvinceName: String(healthInsurance?.initialRegistrationProvinceName || "").trim(),
      initialRegistrationWardName: String(healthInsurance?.initialRegistrationWardName || "").trim(),
      benefitLevel: String(healthInsurance?.benefitLevel || "").trim(),
      referralPaper: String(healthInsurance?.referralPaper || "").trim(),
    },
  };
}

function validateUsernameAvailability(query) {
  const username = query?.username;
  if (!username || typeof username !== "string") {
    throw new HttpError(400, "username is required");
  }

  return {
    username: username.trim(),
  };
}

function validateRegistrationAvailability(query) {
  const { email, phone, identityNo, username } = query || {};

  if (
    email === undefined &&
    phone === undefined &&
    identityNo === undefined &&
    username === undefined
  ) {
    throw new HttpError(400, "at least one registration field is required");
  }

  return {
    email: typeof email === "string" ? email.trim() : "",
    phone: typeof phone === "string" ? phone.trim() : "",
    identityNo: typeof identityNo === "string" ? identityNo.trim() : "",
    username: typeof username === "string" ? username.trim() : "",
  };
}

function validateResetPassword(body) {
  const { phone, identityNo, password } = body || {};

  if (!phone || typeof phone !== "string") {
    throw new HttpError(400, "phone is required");
  }
  if (!identityNo || typeof identityNo !== "string") {
    throw new HttpError(400, "identityNo is required");
  }
  if (!password || typeof password !== "string") {
    throw new HttpError(400, "password is required");
  }

  return {
    phone: phone.trim(),
    identityNo: identityNo.trim(),
    password,
  };
}

function validateOtpRequest(body) {
  const { phone, purpose = "PUBLIC_BOOKING" } = body || {};
  if (!phone || typeof phone !== "string") {
    throw new HttpError(400, "phone is required");
  }

  return {
    phone: phone.trim(),
    purpose: String(purpose || "PUBLIC_BOOKING").trim().toUpperCase(),
  };
}

function validateOtpVerification(body) {
  const { requestId, phone, code, purpose = "PUBLIC_BOOKING" } = body || {};
  if (!requestId || typeof requestId !== "string") {
    throw new HttpError(400, "requestId is required");
  }
  if (!phone || typeof phone !== "string") {
    throw new HttpError(400, "phone is required");
  }
  if (!code || typeof code !== "string") {
    throw new HttpError(400, "code is required");
  }

  return {
    requestId: requestId.trim(),
    phone: phone.trim(),
    code: code.trim(),
    purpose: String(purpose || "PUBLIC_BOOKING").trim().toUpperCase(),
  };
}

module.exports = {
  validateLogin,
  validateRegistrationAvailability,
  validateOtpRequest,
  validateOtpVerification,
  validateRegister,
  validateResetPassword,
  validateUsernameAvailability,
};
