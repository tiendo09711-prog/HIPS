const { HttpError } = require("../utils/httpError");
const { hasAnyPermission, normalizePermissionCode } = require("../services/rbac.service");

function requirePermission(...requiredCodes) {
  const normalized = requiredCodes.map(normalizePermissionCode).filter(Boolean);

  return function (req, res, next) {
    if (!req.user) return next(new HttpError(401, "Not authenticated"));
    if (!normalized.length) return next();
    if (hasAnyPermission(req.user, normalized)) return next();
    return next(new HttpError(403, "Forbidden: insufficient permission"));
  };
}

module.exports = { requirePermission };
