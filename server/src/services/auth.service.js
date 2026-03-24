const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { HttpError } = require("../utils/httpError");
const { User } = require("../models/User");

function looksLikeBcryptHash(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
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

  const query = rawInput.includes("@")
    ? { email: normalizedInput }
    : {
        $or: [
          { username: rawInput },
          { username: normalizedInput },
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

module.exports = { loginWithPassword, signAccessToken };