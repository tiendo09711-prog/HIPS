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

module.exports = { validateLogin };
