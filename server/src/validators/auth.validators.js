const { HttpError } = require("../utils/httpError");

function validateLogin(body) {
  const { emailOrUsername, password } = body || {};
  if (!emailOrUsername || typeof emailOrUsername !== "string") {
    throw new HttpError(400, "emailOrUsername is required");
  }
  if (!password || typeof password !== "string") {
    throw new HttpError(400, "password is required");
  }
  return { emailOrUsername: emailOrUsername.trim(), password };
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
  if (!healthInsurance?.cardNumber || typeof healthInsurance.cardNumber !== "string") {
    throw new HttpError(400, "healthInsurance.cardNumber is required");
  }
  if (!healthInsurance?.initialRegistrationPlace && !healthInsurance?.initialRegistrationWardName) {
    throw new HttpError(400, "healthInsurance.initialRegistrationPlace is required");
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
  validateOtpRequest,
  validateOtpVerification,
  validateRegister,
};
