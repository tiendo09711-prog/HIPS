const mongoose = require("mongoose");
const { HttpError } = require("../utils/httpError");
const { AuditLog } = require("../models/AuditLog");

const MEDICAL_RECORD_FIELD_LABELS = [
  { field: "chiefComplaint", label: "Ly do kham" },
  { field: "diagnosis.code", label: "Ma chan doan" },
  { field: "diagnosis.name", label: "Ten chan doan" },
  { field: "clinicalNotes", label: "Ghi chu lam sang" },
  { field: "vitalSigns.bp", label: "Huyet ap" },
  { field: "vitalSigns.pulse", label: "Mach" },
  { field: "vitalSigns.temp", label: "Nhiet do" },
  { field: "vitalSigns.spo2", label: "SpO2" },
  { field: "vitalSigns.weight", label: "Can nang" },
  { field: "attachments", label: "Dinh kem" },
];

function toObjectId(value) {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;

  const raw = String(value).trim();
  if (!mongoose.Types.ObjectId.isValid(raw)) return null;
  return new mongoose.Types.ObjectId(raw);
}

function getValueByPath(input, path) {
  return path.split(".").reduce((acc, key) => (acc == null ? acc : acc[key]), input);
}

function normalizeMedicalRecordSnapshot(record = {}) {
  return {
    chiefComplaint: String(record?.chiefComplaint || ""),
    diagnosis: {
      code: String(record?.diagnosis?.code || ""),
      name: String(record?.diagnosis?.name || ""),
    },
    clinicalNotes: String(record?.clinicalNotes || ""),
    vitalSigns: {
      bp: String(record?.vitalSigns?.bp || ""),
      pulse: record?.vitalSigns?.pulse ?? null,
      temp: record?.vitalSigns?.temp ?? null,
      spo2: record?.vitalSigns?.spo2 ?? null,
      weight: record?.vitalSigns?.weight ?? null,
    },
    attachments: Array.isArray(record?.attachments) ? record.attachments.map((item) => String(item || "")) : [],
  };
}

function isDeepEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function buildMedicalRecordChanges(previousSnapshot, nextSnapshot) {
  return MEDICAL_RECORD_FIELD_LABELS.reduce((changes, item) => {
    const before = getValueByPath(previousSnapshot, item.field);
    const after = getValueByPath(nextSnapshot, item.field);

    if (!isDeepEqual(before, after)) {
      changes.push({
        field: item.field,
        label: item.label,
        before,
        after,
      });
    }

    return changes;
  }, []);
}

function buildMedicalRecordAuditSummary({ action, changes = [], revision = 0 }) {
  if (action === "MEDICAL_RECORD_CREATED") {
    if (changes.length === 0) {
      return `Khoi tao benh an lan ${revision} chua co noi dung nghiep vu.`;
    }
    return `Khoi tao benh an lan ${revision} voi ${changes.length} truong du lieu.`;
  }

  if (changes.length === 0) {
    return `Luu benh an lan ${revision} khong thay doi du lieu nghiep vu.`;
  }

  return `Cap nhat benh an lan ${revision}: ${changes.length} truong thay doi.`;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || "";
}

async function createMedicalRecordAuditLog({
  req,
  appointment = null,
  encounter = null,
  staffProfile = null,
  previousRecord = null,
  currentRecord = null,
}) {
  const db = mongoose.connection.db;
  if (!db) {
    throw new HttpError(500, "Database connection is not ready");
  }
  if (!currentRecord?._id) {
    throw new HttpError(500, "Cannot create medical record audit without saved record");
  }

  const action = previousRecord ? "MEDICAL_RECORD_UPDATED" : "MEDICAL_RECORD_CREATED";
  const before = previousRecord ? normalizeMedicalRecordSnapshot(previousRecord) : normalizeMedicalRecordSnapshot();
  const after = normalizeMedicalRecordSnapshot(currentRecord);
  const changes = buildMedicalRecordChanges(before, after);
  const createdAt = new Date();

  const auditLog = {
    tenantId: toObjectId(currentRecord.tenantId) || currentRecord.tenantId,
    action,
    entity: "MEDICAL_RECORD",
    entityId: toObjectId(currentRecord._id) || currentRecord._id,
    patientId: toObjectId(currentRecord.patientId) || currentRecord.patientId,
    encounterId: toObjectId(currentRecord.encounterId) || currentRecord.encounterId,
    appointmentId: toObjectId(appointment?._id) || appointment?._id || null,
    revision: Number(currentRecord.revision || 0),
    ip: getClientIp(req),
    actor: {
      userId: toObjectId(req.user?.id) || req.user?.id || null,
      staffProfileId: toObjectId(staffProfile?._id) || staffProfile?._id || null,
      fullName: staffProfile?.fullName || req.user?.username || "",
      staffType: staffProfile?.staffType || "",
      role: req.user?.role || "",
      username: req.user?.username || "",
      email: req.user?.email || "",
    },
    summary: buildMedicalRecordAuditSummary({
      action,
      changes,
      revision: Number(currentRecord.revision || 0),
    }),
    changedFields: changes.map((item) => item.field),
    changes,
    before,
    after,
    createdAt,
  };

  const created = await AuditLog.create(auditLog);
  return created.toObject();
}

module.exports = {
  createMedicalRecordAuditLog,
};
