const { asyncHandler } = require("../utils/asyncHandler");
const {
  validateLogin,
  validateOtpRequest,
  validateOtpVerification,
  validateRegister,
} = require("../validators/auth.validators");
const {
  loginWithPassword,
  registerPatient,
  requestPhoneOtp,
  verifyPhoneOtp,
} = require("../services/auth.service");
const { HttpError } = require("../utils/httpError");
const { getPortalUrlByRole } = require("../utils/portalMap");
const { Tenant } = require("../models/Tenant");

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
    accessToken: result.accessToken,
    user: result.user,
    targetPortal: getPortalUrlByRole(result.user.role),
  });
});

function resolveTenantId(req) {
  return req.body?.tenantId || req.query?.tenantId || req.headers["x-tenant-id"] || process.env.DEFAULT_TENANT_ID || "";
}

const register = asyncHandler(async (req, res) => {
  const tenantId = resolveTenantId(req);
  if (!tenantId) {
    throw new HttpError(400, "tenantId is required");
  }

  const payload = validateRegister(req.body || {});
  const result = await registerPatient({
    tenantId,
    ...payload,
  });

  res.cookie("hips_access_token", result.accessToken, getCookieOptions());

  res.status(201).json({
    accessToken: result.accessToken,
    user: result.user,
    targetPortal: getPortalUrlByRole(result.user.role),
  });
});

const requestOtp = asyncHandler(async (req, res) => {
  const tenantId = resolveTenantId(req);
  if (!tenantId) {
    throw new HttpError(400, "tenantId is required");
  }

  const payload = validateOtpRequest(req.body || {});
  const result = await requestPhoneOtp({
    tenantId,
    ...payload,
  });

  res.status(201).json(result);
});

const verifyOtp = asyncHandler(async (req, res) => {
  const tenantId = resolveTenantId(req);
  if (!tenantId) {
    throw new HttpError(400, "tenantId is required");
  }

  const payload = validateOtpVerification(req.body || {});
  const result = await verifyPhoneOtp({
    tenantId,
    ...payload,
  });

  res.json(result);
});

const me = asyncHandler(async (req, res) => {
  const tenant = req.user?.tenantId
    ? await Tenant.findById(req.user.tenantId)
        .select("code name address phone isActive appointmentCancelCutoffHours")
        .lean()
    : null;

  res.json({
    user: req.user,
    tenant,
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

module.exports = {
  login,
  logout,
  me,
  register,
  requestOtp,
  verifyOtp,
};
