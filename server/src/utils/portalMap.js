const PORTAL_BY_ROLE = {
  PUBLIC: process.env.PUBLIC_PORTAL_URL || "http://localhost:5173",
  PATIENT: process.env.PATIENT_PORTAL_URL || "http://localhost:5174",
  STAFF: process.env.STAFF_PORTAL_URL || "http://localhost:5175",
  ADMIN: process.env.ADMIN_PORTAL_URL || "http://localhost:5176",
  GOV: process.env.GOV_PORTAL_URL || "http://localhost:5177",
};

function getPortalUrlByRole(role) {
  return PORTAL_BY_ROLE[role] || PORTAL_BY_ROLE.PUBLIC;
}

module.exports = { PORTAL_BY_ROLE, getPortalUrlByRole };