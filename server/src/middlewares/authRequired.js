const jwt = require("jsonwebtoken");
const { HttpError } = require("../utils/httpError");
const { User } = require("../models/User");
const { loadPermissionCodesForRole } = require("../services/rbac.service");

const AUTH_SCOPE_COOKIES = {
  patient: "hips_patient_access_token",
  internal: "hips_internal_access_token",
};

function resolveAuthScope(req) {
  return String(req.headers["x-auth-scope"] || "")
    .trim()
    .toLowerCase();
}

function getCookieTokenByScope(req) {
  const scope = resolveAuthScope(req);
  const scopedCookie = AUTH_SCOPE_COOKIES[scope];

  if (scopedCookie) {
    return req.cookies?.[scopedCookie] || null;
  }

  return (
    req.cookies?.hips_access_token ||
    req.cookies?.[AUTH_SCOPE_COOKIES.patient] ||
    req.cookies?.[AUTH_SCOPE_COOKIES.internal] ||
    null
  );
}

async function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const bearerToken = header.startsWith("Bearer ") ? header.slice(7) : null;
  const cookieToken = getCookieTokenByScope(req);
  const token = bearerToken || cookieToken;

  if (!token) return next(new HttpError(401, "Missing authentication token"));

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).lean();

    if (!user) return next(new HttpError(401, "Invalid token (user not found)"));
    if (user.status !== "ACTIVE") return next(new HttpError(403, "User is not active"));

    const permissionContext = await loadPermissionCodesForRole(user.role);

    req.user = {
      id: String(user._id),
      tenantId: String(user.tenantId),
      role: user.role,
      email: user.email,
      username: user.username,
      permissions: permissionContext.permissionCodes,
      permissionSource: permissionContext.source,
    };

    return next();
  } catch {
    return next(new HttpError(401, "Invalid or expired token"));
  }
}

module.exports = { authRequired };
