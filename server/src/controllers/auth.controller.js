const { asyncHandler } = require("../utils/asyncHandler");
const { validateLogin, validateRegister } = require("../validators/auth.validators");
const { loginWithPassword, registerPatientAccount } = require("../services/auth.service");
const { getPortalUrlByRole } = require("../utils/portalMap");

function resolveTenantId(req) {
  return req.query.tenantId || req.headers["x-tenant-id"] || process.env.DEFAULT_TENANT_ID || "";
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

const login = asyncHandler(async (req, res) => {
  const { emailOrUsername, password } = validateLogin(req.body);
  const result = await loginWithPassword(emailOrUsername, password);

  res.cookie("hips_access_token", result.accessToken, getCookieOptions());

  res.json({
    user: result.user,
    targetPortal: getPortalUrlByRole(result.user.role),
  });
});

const me = asyncHandler(async (req, res) => {
  res.json({
    user: req.user,
    targetPortal: getPortalUrlByRole(req.user.role),
  });
});

const logout = asyncHandler(async (req, res) => {
  const isProd = process.env.NODE_ENV === "production";

  res.clearCookie("hips_access_token", {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
  });

  res.json({ success: true });
});

const register = asyncHandler(async (req, res) => {
  const tenantId = resolveTenantId(req);
  const payload = validateRegister(req.body);
  const result = await registerPatientAccount({
    tenantId,
    ...payload,
  });

  res.status(201).json({
    success: true,
    user: result.user,
    targetPortal: getPortalUrlByRole("PATIENT"),
  });
});

module.exports = { login, me, logout, register };
