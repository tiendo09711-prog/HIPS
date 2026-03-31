const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const fs = require("fs/promises");
const mongoose = require("mongoose");
const path = require("path");
const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { StaffProfile } = require("../models/StaffProfile");
const { Schedule } = require("../models/Schedule");
const { Appointment } = require("../models/Appointment");
const { Encounter } = require("../models/Encounter");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { User } = require("../models/User");

const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const MIME_EXTENSION_MAP = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "text/plain": ".txt",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizeStaffType(value) {
  void value;
  return "DOCTOR";
}

function looksLikeBcryptHash(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
}

async function verifyPassword(input, passwordHash) {
  if (looksLikeBcryptHash(passwordHash)) {
    return bcrypt.compare(String(input || ""), passwordHash);
  }
  return String(input || "") === String(passwordHash || "");
}

function validateNextPassword(value) {
  const password = String(value || "");
  if (password.length < 7) {
    throw new HttpError(400, "Mật khẩu mới phải dài hơn 6 ký tự.");
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new HttpError(400, "Mật khẩu mới phải có cả chữ và số.");
  }
  return password;
}

function normalizeAttachmentName(fileName, mimeType) {
  const parsed = path.parse(String(fileName || "attachment"));
  const safeBaseName = String(parsed.name || "attachment")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "attachment";

  const normalizedExt = String(parsed.ext || "").toLowerCase();
  const safeExt = /^[a-z0-9.]{0,10}$/.test(normalizedExt)
    ? normalizedExt
    : "";

  return {
    safeBaseName,
    extension: safeExt || MIME_EXTENSION_MAP[mimeType] || ".bin",
  };
}

function decodeBase64Payload(value) {
  const normalized = String(value || "").replace(/^data:[^;]+;base64,/, "");
  return Buffer.from(normalized, "base64");
}

function buildAttachmentUrl(req, relativePath) {
  const normalized = relativePath.split(path.sep).join("/");
  return `${req.protocol}://${req.get("host")}/${normalized}`;
}

function normalizeAttachmentList(items) {
  if (!Array.isArray(items)) return [];

  return items
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item.url === "string") return item.url;
      return "";
    })
    .filter(Boolean);
}

async function getStaffProfileByUser(req) {
  const tenantId = req.user?.tenantId;
  const userId = req.user?.id;

  if (!tenantId || !userId) throw new HttpError(401, "Unauthorized");

  const profile = await StaffProfile.findOne({
    tenantId,
    userId,
    isDeleted: { $ne: true },
    isActive: true,
  })
    .populate("departmentId", "name location phone")
    .lean();

  if (!profile) {
    throw new HttpError(
      404,
      "Staff profile not found. Hãy kiểm tra users và staffProfiles đã link đúng userId chưa."
    );
  }

  return profile;
}

async function getCurrentStaffContext(req) {
  const staffProfile = await getStaffProfileByUser(req);
  const staffType = normalizeStaffType();

  return {
    staffProfile,
    staffType,
    canFinalizeVisit: true,
    canPrescribe: true,
    canEditDiagnosis: true,
    canManageLabs: true,
    canTakeIntake: true,
  };
}

function normalizeStaffProfileOutput(profile) {
  if (!profile) return profile;
  return {
    ...profile,
    staffType: "DOCTOR",
  };
}

function assertCapability(ctx, allowed, message) {
  if (!allowed) throw new HttpError(403, message || "Bạn không có quyền thực hiện thao tác này.");
  return ctx;
}

async function mustAppointmentOfCurrentStaff(req, appointmentId) {
  if (!isValidObjectId(appointmentId)) throw new HttpError(400, "Invalid appointment id");

  const ctx = await getCurrentStaffContext(req);
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    tenantId: req.user.tenantId,
    staffId: ctx.staffProfile._id,
  })
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .lean();

  if (!appointment) throw new HttpError(404, "Appointment not found for current staff");

  return { ...ctx, appointment };
}

async function ensureEncounterForAppointment(req, appointment, staffProfile) {
  let encounter = await Encounter.findOne({
    tenantId: req.user.tenantId,
    appointmentId: appointment._id,
  });

  if (!encounter) {
    encounter = await Encounter.create({
      tenantId: req.user.tenantId,
      appointmentId: appointment._id,
      patientId: appointment.patientId._id || appointment.patientId,
      staffId: staffProfile._id,
      departmentId: appointment.departmentId._id || appointment.departmentId,
      encounterAt: new Date(),
      status: appointment.status === "DONE" ? "FINISHED" : "IN_PROGRESS",
      notes: "",
    });
  }

  return encounter;
}

function mapAppointment(item) {
  return {
    ...item,
    patient: item.patientId
      ? {
          _id: item.patientId._id,
          fullName: item.patientId.fullName,
          phone: item.patientId.phone,
          email: item.patientId.email,
          address: item.patientId.address,
          identityNo: item.patientId.identityNo,
          emergencyContact: item.patientId.emergencyContact,
        }
      : null,
    department: item.departmentId
      ? {
          _id: item.departmentId._id,
          name: item.departmentId.name,
          location: item.departmentId.location,
          phone: item.departmentId.phone,
        }
      : null,
    schedule: item.scheduleId
      ? {
          _id: item.scheduleId._id,
          date: item.scheduleId.date,
          status: item.scheduleId.status,
          slots: item.scheduleId.slots,
        }
      : null,
    patientId: item.patientId?._id || item.patientId,
    departmentId: item.departmentId?._id || item.departmentId,
    scheduleId: item.scheduleId?._id || item.scheduleId,
  };
}

const getMyStaffProfile = asyncHandler(async (req, res) => {
  const ctx = await getCurrentStaffContext(req);
  const profile = ctx.staffProfile;
  res.json({
    item: {
      ...normalizeStaffProfileOutput(profile),
      permissions: {
        canFinalizeVisit: ctx.canFinalizeVisit,
        canPrescribe: ctx.canPrescribe,
        canEditDiagnosis: ctx.canEditDiagnosis,
        canManageLabs: ctx.canManageLabs,
        canTakeIntake: ctx.canTakeIntake,
      },
      department: profile.departmentId
        ? {
            _id: profile.departmentId._id,
            name: profile.departmentId.name,
            location: profile.departmentId.location,
            phone: profile.departmentId.phone,
          }
        : null,
      departmentId: profile.departmentId?._id || profile.departmentId,
      linkedAccount: {
        username: req.user.username,
        email: req.user.email,
      },
    },
  });
});

const changeMyPassword = asyncHandler(async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || "");
  const nextPassword = validateNextPassword(req.body?.newPassword);

  if (!currentPassword) {
    throw new HttpError(400, "currentPassword is required");
  }

  if (currentPassword === nextPassword) {
    throw new HttpError(400, "Mật khẩu mới phải khác mật khẩu hiện tại.");
  }

  const user = await User.findOne({
    _id: req.user.id,
    tenantId: req.user.tenantId,
    role: "STAFF",
  });

  if (!user) {
    throw new HttpError(404, "Staff user not found");
  }

  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) {
    throw new HttpError(400, "Mật khẩu hiện tại không đúng.");
  }

  user.passwordHash = await bcrypt.hash(nextPassword, 10);
  await user.save();

  res.json({ ok: true, message: "Đổi mật khẩu thành công." });
});

const getMySchedules = asyncHandler(async (req, res) => {
  const ctx = await getCurrentStaffContext(req);
  const items = await Schedule.find({
    tenantId: req.user.tenantId,
    staffId: ctx.staffProfile._id,
    isDeleted: { $ne: true },
  })
    .populate("departmentId", "name location phone")
    .sort({ date: -1, _id: -1 })
    .lean();

  res.json({
    items: items.map((item) => ({
      ...item,
      department: item.departmentId
        ? {
            _id: item.departmentId._id,
            name: item.departmentId.name,
            location: item.departmentId.location,
            phone: item.departmentId.phone,
          }
        : null,
      departmentId: item.departmentId?._id || item.departmentId,
    })),
  });
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const ctx = await getCurrentStaffContext(req);
  const items = await Appointment.find({
    tenantId: req.user.tenantId,
    staffId: ctx.staffProfile._id,
  })
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items: items.map(mapAppointment) });
});

const getAppointmentContext = asyncHandler(async (req, res) => {
  const { appointment, staffType } = await mustAppointmentOfCurrentStaff(req, req.params.id);

  const encounter = await Encounter.findOne({
    tenantId: req.user.tenantId,
    appointmentId: appointment._id,
  }).lean();

  const [medicalRecord, labs, prescriptions] = await Promise.all([
    encounter
      ? MedicalRecord.findOne({ tenantId: req.user.tenantId, encounterId: encounter._id }).sort({ updatedAt: -1 }).lean()
      : null,
    encounter
      ? LabResult.find({ tenantId: req.user.tenantId, encounterId: encounter._id }).sort({ resultAt: -1, _id: -1 }).lean()
      : [],
    encounter
      ? Prescription.find({ tenantId: req.user.tenantId, encounterId: encounter._id }).sort({ createdAt: -1, _id: -1 }).lean()
      : [],
  ]);

  res.json({
    appointment: mapAppointment(appointment),
    patient: appointment.patient,
    encounter,
    medicalRecord,
    labs,
    prescriptions,
    staffType,
  });
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { staffProfile } = await mustAppointmentOfCurrentStaff(req, req.params.id);
  const allowed = ["PENDING", "CONFIRMED", "CHECKED_IN", "CANCELLED", "DONE"];
  const canFinalizeVisit = true;

  const status = String(req.body?.status || "").trim().toUpperCase();
  if (!allowed.includes(status)) {
    throw new HttpError(
      403,
      canFinalizeVisit
        ? "Invalid appointment status"
        : "Staff chỉ được tiếp nhận/check-in hoặc hủy lịch, không được hoàn tất ca khám."
    );
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId, staffId: staffProfile._id },
    { $set: { status } },
    { new: true }
  )
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .lean();

  if (!updated) throw new HttpError(404, "Appointment not found for current staff");

  if (["CHECKED_IN", "DONE"].includes(status)) {
    const encounter = await ensureEncounterForAppointment(req, updated, staffProfile);
    await Encounter.findByIdAndUpdate(encounter._id, {
      $set: { status: status === "DONE" ? "FINISHED" : "IN_PROGRESS" },
    });
  }

  res.json({ item: mapAppointment(updated) });
});

const upsertMedicalRecord = asyncHandler(async (req, res) => {
  const {
    appointmentId,
    patientId,
    chiefComplaint = "",
    diagnosis = {},
    clinicalNotes = "",
    vitalSigns = {},
    attachments = [],
  } = req.body || {};

  const ctx = assertCapability(
    await mustAppointmentOfCurrentStaff(req, appointmentId),
    true,
    "Bạn không có quyền cập nhật bệnh án."
  );

  if (String(ctx.appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, ctx.appointment, ctx.staffProfile);

  const updateData = {
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    patientId,
    chiefComplaint,
    clinicalNotes,
    vitalSigns: {
      bp: vitalSigns?.bp || "",
      pulse: vitalSigns?.pulse ?? null,
      temp: vitalSigns?.temp ?? null,
      spo2: vitalSigns?.spo2 ?? null,
      weight: vitalSigns?.weight ?? null,
    },
    attachments: normalizeAttachmentList(attachments),
    updatedBy: req.user.id,
    updatedAt: new Date(),
  };

  if (ctx.canEditDiagnosis) {
    updateData.diagnosis = {
      code: diagnosis?.code || "",
      name: diagnosis?.name || "",
    };
  }

  const updateOps = {
    $set: updateData,
    $setOnInsert: {
      createdBy: req.user.id,
    },
  };

  if (!ctx.canEditDiagnosis) {
    updateOps.$setOnInsert.diagnosis = {
      code: "",
      name: "",
    };
  }

  const item = await MedicalRecord.findOneAndUpdate(
    { tenantId: req.user.tenantId, encounterId: encounter._id },
    updateOps,
    { upsert: true, new: true }
  ).lean();

  res.json({ item });
});

const uploadMedicalRecordAttachment = asyncHandler(async (req, res) => {
  const {
    appointmentId,
    fileName = "",
    mimeType = "",
    contentBase64 = "",
  } = req.body || {};

  if (!contentBase64) {
    throw new HttpError(400, "contentBase64 is required");
  }

  const normalizedMimeType = String(mimeType || "").toLowerCase();
  if (!ALLOWED_ATTACHMENT_TYPES.has(normalizedMimeType)) {
    throw new HttpError(400, "Unsupported attachment type");
  }

  const { appointment } = await mustAppointmentOfCurrentStaff(req, appointmentId);
  const buffer = decodeBase64Payload(contentBase64);

  if (!buffer.length) {
    throw new HttpError(400, "Attachment content is empty");
  }

  if (buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new HttpError(400, "Attachment exceeds 5MB limit");
  }

  const { safeBaseName, extension } = normalizeAttachmentName(fileName, normalizedMimeType);
  const generatedName = `${Date.now()}-${crypto.randomUUID()}__${safeBaseName}${extension}`;
  const relativeDir = path.join("uploads", "medical-records", String(req.user.tenantId), String(appointment._id));
  const absoluteDir = path.resolve(__dirname, "..", "..", relativeDir);

  await fs.mkdir(absoluteDir, { recursive: true });

  const absolutePath = path.join(absoluteDir, generatedName);
  await fs.writeFile(absolutePath, buffer);

  const relativePath = path.join(relativeDir, generatedName);
  const url = buildAttachmentUrl(req, relativePath);

  res.status(201).json({
    item: {
      url,
      fileName: `${safeBaseName}${extension}`,
      mimeType: normalizedMimeType,
      size: buffer.length,
    },
  });
});

const createLab = asyncHandler(async (req, res) => {
  const { appointmentId, patientId, items = [], status = "FINAL", note = "", resultAt = null } = req.body || {};
  const appointmentCtx = await mustAppointmentOfCurrentStaff(req, appointmentId);
  const ctx = assertCapability(
    appointmentCtx,
    appointmentCtx.canManageLabs,
    "Chỉ doctor mới được nhập kết quả xét nghiệm."
  );

  if (String(ctx.appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, ctx.appointment, ctx.staffProfile);

  const item = await LabResult.create({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    patientId,
    orderedByStaffId: ctx.staffProfile._id,
    items,
    status,
    note,
    resultAt: resultAt ? new Date(resultAt) : new Date(),
  });

  res.status(201).json({ item });
});

const updateLab = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canManageLabs,
    "Chỉ doctor mới được sửa kết quả xét nghiệm."
  );

  const { items = [], status = "FINAL", note = "", resultAt = null } = req.body || {};
  const item = await LabResult.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId },
    {
      $set: {
        items,
        status,
        note,
        resultAt: resultAt ? new Date(resultAt) : null,
      },
    },
    { new: true }
  ).lean();

  if (!item) throw new HttpError(404, "Lab result not found");
  res.json({ item, actorStaffType: ctx.staffType });
});

const createPrescription = asyncHandler(async (req, res) => {
  const { appointmentId, patientId, medications = [], status = "ISSUED" } = req.body || {};
  const appointmentCtx = await mustAppointmentOfCurrentStaff(req, appointmentId);
  const ctx = assertCapability(
    appointmentCtx,
    appointmentCtx.canPrescribe,
    "Chỉ doctor mới được kê đơn thuốc."
  );

  if (String(ctx.appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, ctx.appointment, ctx.staffProfile);

  const item = await Prescription.create({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    patientId,
    prescribedByStaffId: ctx.staffProfile._id,
    medications,
    status,
    createdAt: new Date(),
  });

  res.status(201).json({ item });
});

const updatePrescription = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canPrescribe,
    "Chỉ doctor mới được sửa đơn thuốc."
  );

  const { medications = [], status = "ISSUED" } = req.body || {};
  const item = await Prescription.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId },
    { $set: { medications, status } },
    { new: true }
  ).lean();

  if (!item) throw new HttpError(404, "Prescription not found");
  res.json({ item, actorStaffType: ctx.staffType });
});

module.exports = {
  getMyStaffProfile,
  changeMyPassword,
  getMySchedules,
  getMyAppointments,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  uploadMedicalRecordAttachment,
  createLab,
  updateLab,
  createPrescription,
  updatePrescription,
};
