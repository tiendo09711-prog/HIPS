const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { HttpError } = require("../utils/httpError");
const { User } = require("../models/User");

async function loginWithPassword(emailOrUsername, password) {
  const query = emailOrUsername.includes("@")
    ? { email: emailOrUsername.toLowerCase() }
    : { username: emailOrUsername };

  const user = await User.findOne(query);
  if (!user) throw new HttpError(401, "Invalid credentials");

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new HttpError(401, "Invalid credentials");

  if (user.status !== "ACTIVE") throw new HttpError(403, "User is not active");

  user.lastLoginAt = new Date();
  await user.save();

  const token = jwt.sign(
    {
      sub: String(user._id),
      tenantId: String(user.tenantId),
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );

  return {
    accessToken: token,
    user: {
      id: String(user._id),
      tenantId: String(user.tenantId),
      email: user.email,
      username: user.username,
      role: user.role,
    },
  };
}

module.exports = { loginWithPassword };
