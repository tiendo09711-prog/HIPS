const jwt = require("jsonwebtoken");
const { HttpError } = require("../utils/httpError");
const { User } = require("../models/User");
const { loadPermissionCodesForRole } = require("../services/rbac.service");

async function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const bearerToken = header.startsWith("Bearer ") ? header.slice(7) : null;
  const cookieToken = req.cookies?.hips_access_token || null;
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
