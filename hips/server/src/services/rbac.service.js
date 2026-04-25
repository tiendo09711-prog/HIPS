const { Permission } = require("../models/Permission");
const { Role } = require("../models/Role");
const { RolePermission } = require("../models/RolePermission");

const LEGACY_ROLE_PERMISSION_MAP = {
  ADMIN: [
    "NEWS_MANAGE",
    "DEPARTMENT_MANAGE",
    "USER_MANAGE",
    "APPOINTMENT_MANAGE",
    "MEDICAL_RECORD_WRITE",
    "REPORT_VIEW",
    "EPIDEMIC_REPORT_VIEW",
  ],
  STAFF: ["APPOINTMENT_MANAGE", "MEDICAL_RECORD_WRITE"],
  GOV: ["REPORT_VIEW", "EPIDEMIC_REPORT_VIEW"],
  PATIENT: [],
};

function normalizePermissionCode(value) {
  return String(value || "").trim().toUpperCase();
}

function uniqueCodes(values = []) {
  return [...new Set(values.map(normalizePermissionCode).filter(Boolean))];
}

async function loadPermissionCodesForRole(roleName) {
  const normalizedRole = String(roleName || "").trim().toUpperCase();
  const legacyPermissions = uniqueCodes(LEGACY_ROLE_PERMISSION_MAP[normalizedRole] || []);

  if (!normalizedRole) {
    return {
      role: null,
      permissionCodes: legacyPermissions,
      source: "legacy",
    };
  }

  const role = await Role.findOne({ name: normalizedRole }).lean();
  if (!role?._id) {
    return {
      role: null,
      permissionCodes: legacyPermissions,
      source: "legacy",
    };
  }

  const mappings = await RolePermission.find({ roleId: role._id }).select("permissionCode").lean();
  const mappedCodes = uniqueCodes(mappings.map((item) => item.permissionCode));

  if (!mappedCodes.length) {
    return {
      role,
      permissionCodes: legacyPermissions,
      source: "legacy",
    };
  }

  const registeredPermissions = await Permission.find({ code: { $in: mappedCodes } }).select("code").lean();
  const registeredCodes = uniqueCodes(registeredPermissions.map((item) => item.code));

  return {
    role,
    permissionCodes: registeredCodes.length ? registeredCodes : mappedCodes,
    source: "database",
  };
}

function hasAnyPermission(user, requiredCodes = []) {
  const granted = uniqueCodes(user?.permissions || []);
  const required = uniqueCodes(requiredCodes);
  if (!required.length) return true;
  if (!granted.length) return false;
  return required.some((code) => granted.includes(code));
}

module.exports = {
  hasAnyPermission,
  loadPermissionCodesForRole,
  normalizePermissionCode,
};
