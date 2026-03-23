const { HttpError } = require("../utils/httpError");

function requireRole(...allowedRoles) {
  return function (req, res, next) {
    if (!req.user) return next(new HttpError(401, "Not authenticated"));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new HttpError(403, "Forbidden: insufficient role"));
    }
    return next();
  };
}

module.exports = { requireRole };
