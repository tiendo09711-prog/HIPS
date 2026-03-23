const { asyncHandler } = require("../utils/asyncHandler");
const { validateLogin } = require("../validators/auth.validators");
const { loginWithPassword } = require("../services/auth.service");

const login = asyncHandler(async (req, res) => {
  const { emailOrUsername, password } = validateLogin(req.body);
  const result = await loginWithPassword(emailOrUsername, password);
  res.json(result);
});

const me = asyncHandler(async (req, res) => {
  // authRequired already sets req.user
  res.json({ user: req.user });
});

module.exports = { login, me };
