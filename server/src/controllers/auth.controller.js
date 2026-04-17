const { asyncHandler } = require("../utils/asyncHandler");
const {
  validateLogin,
  validateOtpRequest,
  validateOtpVerification,
  validateRegistrationAvailability,
  validateRegister,
  validateResetPassword,
  validateUsernameAvailability,
} = require("../validators/auth.validators");
const {
  checkPatientRegistrationAvailability,
  checkPatientUsernameAvailability,
  loginWithPassword,
  registerPatient,
  requestPhoneOtp,
  resetPatientPassword,
  signAccessToken,
  verifyPhoneOtp,
} = require("../services/auth.service");
const { HttpError } = require("../utils/httpError");
const { getPortalUrlByRole } = require("../utils/portalMap");
const { Tenant } = require("../models/Tenant");

const AUTH_SCOPE_COOKIES = {
  patient: "hips_patient_access_token",
  internal: "hips_internal_access_token",
  default: "hips_access_token",
};

function resolveAuthScope(req) {
  return String(req.headers["x-auth-scope"] || "")
    .trim()
    .toLowerCase();
}

function getCookieName(scope = "") {
  return AUTH_SCOPE_COOKIES[scope] || AUTH_SCOPE_COOKIES.default;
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

function setScopedAuthCookie(req, res, accessToken, scope = "") {
  const cookieOptions = getCookieOptions();
  const cookieName = getCookieName(scope);

  res.cookie(cookieName, accessToken, cookieOptions);

  if (!scope) {
    return;
  }

  res.clearCookie(AUTH_SCOPE_COOKIES.default, {
    ...cookieOptions,
    maxAge: undefined,
  });
}

function clearScopedAuthCookie(req, res) {
  const isProd = process.env.NODE_ENV === "production";
  const cookieOptions = {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
  };
  const scope = resolveAuthScope(req);
  const scopeCookieName = getCookieName(scope);
  const cookieNames = scope
    ? [scopeCookieName, AUTH_SCOPE_COOKIES.default]
    : Array.from(new Set(Object.values(AUTH_SCOPE_COOKIES)));

  cookieNames.forEach((cookieName) => {
    res.clearCookie(cookieName, cookieOptions);
  });
}

const login = asyncHandler(async (req, res) => {
  const { identifier, password } = validateLogin(req.body);
  const result = await loginWithPassword(identifier, password, resolveTenantId(req));

  setScopedAuthCookie(req, res, result.accessToken);

  res.json({
    accessToken: result.accessToken,
    user: result.user,
    targetPortal: getPortalUrlByRole(result.user.role),
  });
});

const loginPatient = asyncHandler(async (req, res) => {
  const { identifier, password } = validateLogin(req.body);
  const result = await loginWithPassword(identifier, password, resolveTenantId(req), {
    allowedRoles: ["PATIENT"],
    invalidRoleMessage: "Tài khoản nội bộ không đăng nhập tại cổng bệnh nhân",
  });

  setScopedAuthCookie(req, res, result.accessToken, "patient");

  res.json({
    accessToken: result.accessToken,
    user: result.user,
    targetPortal: getPortalUrlByRole(result.user.role),
  });
});

const loginInternal = asyncHandler(async (req, res) => {
  const { identifier, password } = validateLogin(req.body);
  const result = await loginWithPassword(identifier, password, resolveTenantId(req), {
    allowedRoles: ["STAFF", "ADMIN", "GOV"],
    disallowedRoleMessage: "Tài khoản bệnh nhân không đăng nhập tại cổng SSO nội bộ",
    invalidRoleMessage: "Tài khoản này không có quyền truy cập cổng SSO nội bộ",
  });

  setScopedAuthCookie(req, res, result.accessToken, "internal");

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

  if (result.accessToken) {
    setScopedAuthCookie(req, res, result.accessToken, "patient");
  }

  res.status(201).json({
    accessToken: result.accessToken || null,
    user: result.user,
    targetPortal: result.accessToken ? getPortalUrlByRole(result.user.role) : null,
  });
});

const checkUsername = asyncHandler(async (req, res) => {
  const { username } = validateUsernameAvailability(req.query || {});
  const result = await checkPatientUsernameAvailability(username);
  res.json(result);
});

const checkRegistrationAvailability = asyncHandler(async (req, res) => {
  const tenantId = resolveTenantId(req);
  if (!tenantId) {
    throw new HttpError(400, "tenantId is required");
  }

  const payload = validateRegistrationAvailability(req.query || {});
  const result = await checkPatientRegistrationAvailability({
    tenantId,
    ...payload,
  });

  res.json(result);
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

const resetPassword = asyncHandler(async (req, res) => {
  const tenantId = resolveTenantId(req);
  if (!tenantId) {
    throw new HttpError(400, "tenantId is required");
  }

  const payload = validateResetPassword(req.body || {});
  const result = await resetPatientPassword({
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
  const accessToken = signAccessToken({
    _id: req.user.id,
    tenantId: req.user.tenantId,
    role: req.user.role,
  });

  setScopedAuthCookie(req, res, accessToken, resolveAuthScope(req));

  res.json({
    accessToken,
    user: req.user,
    tenant,
    targetPortal: getPortalUrlByRole(req.user.role),
  });
});

const logout = asyncHandler(async (req, res) => {
  clearScopedAuthCookie(req, res);

  res.json({ success: true });
});

module.exports = {
  login,
  loginInternal,
  loginPatient,
  logout,
  me,
  checkRegistrationAvailability,
  checkUsername,
  register,
  resetPassword,
  requestOtp,
  verifyOtp,
};
