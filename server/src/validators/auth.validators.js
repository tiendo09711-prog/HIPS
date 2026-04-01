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
    username = "",
    password,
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
  if (!password || typeof password !== "string") {
    throw new HttpError(400, "password is required");
  }

  return {
    fullName: fullName.trim(),
    phone: phone.trim(),
    email: email.trim(),
    username: String(username || "").trim(),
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
  validateOtpRequest,
  validateOtpVerification,
  validateRegister,
};
