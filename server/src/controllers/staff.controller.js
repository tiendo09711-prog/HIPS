const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { StaffProfile } = require("../models/StaffProfile");
const { Schedule } = require("../models/Schedule");
const { Appointment } = require("../models/Appointment");
const { Encounter } = require("../models/Encounter");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { MedicationStock } = require("../models/MedicationStock");
const { DrugInventory } = require("../models/DrugInventory");
const { Payment } = require("../models/Payment");
const { User } = require("../models/User");
const {
  cancelAppointmentInvoice,
  recordPayment,
  serializeInvoice,
  syncCashierAdjustmentBilling,
  syncAppointmentBilling,
  syncLabBilling,
  syncPrescriptionBilling,
} = require("../utils/billing");
const {
  LAB_ACTION,
  LAB_STATUS,
  decorateLabResult,
  getLabSortDate,
  normalizeLabItems,
  normalizeLabStatus,
  transitionLabStatus,
} = require("../utils/labWorkflow");
const {
  decorateScheduleWithRuntime,
  isScheduleFromPreviousMonth,
} = require("../utils/scheduleRuntime");
const {
  createAppointmentCancelledNotification,
  createLabResultReadyNotification,
  createPaymentCollectedNotification,
  createPrescriptionNotPurchasedNotification,
  createPrescriptionReadyNotification,
  createPrescriptionVoidedNotification,
} = require("../services/notification.service");
const { createMedicalRecordAuditLog } = require("../services/audit.service");
const { generateMedicalRecordCode } = require("../utils/medicalRecordCode");
const { getStaffCapabilities, normalizeStaffType } = require("../utils/staffCapabilities");
const {
  CLINICAL_PRESCRIPTION_STATUS,
  PHARMACY_FULFILLMENT_STATUS,
  getClinicalPrescriptionStatus,
  getPharmacyFulfillmentStatus,
  toLegacyPrescriptionStatus,
  toLegacyDispensingStatus,
  isClinicalEditableByDoctor,
  isPharmacyFinalStatus,
} = require("../utils/prescriptionWorkflow");
const { getPharmacyRevenueAnalytics } = require("../utils/pharmacyRevenue");

const PATIENT_SUMMARY_POPULATE = "patientCode fullName phone email address identityNo identityDocument healthInsurance emergencyContact";
const CLOSED_APPOINTMENT_STATUSES = ["CANCELLED", "NO_SHOW"];
const APPOINTMENT_NO_SHOW_GRACE_MINUTES = 15;

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizeAppointmentStatus(value) {
  return String(value || "").trim().toUpperCase();
}

function isClosedAppointmentStatus(value) {
  return CLOSED_APPOINTMENT_STATUSES.includes(normalizeAppointmentStatus(value));
}

function shouldIncludeAppointmentLinkedItem(appointment) {
  if (!appointment) return true;
  return !isClosedAppointmentStatus(appointment.status);
}

function buildAppointmentSlotDateTime(dateValue, timeValue) {
  const date = String(dateValue || "").trim();
  const time = String(timeValue || "").trim();
  if (!date || !time) return null;

  const parsed = new Date(`${date}T${time}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function canMarkAppointmentNoShow(appointment) {
  if (!appointment) return false;
  if (!["PENDING", "CONFIRMED"].includes(normalizeAppointmentStatus(appointment.status))) {
    return false;
  }

  const slotEndAt = buildAppointmentSlotDateTime(
    appointment.scheduleId?.date || appointment.schedule?.date || appointment.date,
    appointment.slot?.endTime
  );

  if (!slotEndAt) return false;

  return Date.now() >= slotEndAt.getTime() + (APPOINTMENT_NO_SHOW_GRACE_MINUTES * 60 * 1000);
}

function assertAppointmentOperational(appointment, message = "Appointment is no longer active.") {
  if (isClosedAppointmentStatus(appointment?.status)) {
    throw new HttpError(409, message);
  }
  return appointment;
}

function getMissingDiagnosisFields(record) {
  const missing = [];

  if (!String(record?.diagnosis?.code || "").trim()) {
    missing.push("Mã ICD");
  }
  if (!String(record?.diagnosis?.name || "").trim()) {
    missing.push("Tên chẩn đoán");
  }

  return missing;
}

function formatMissingDiagnosisFields(fields = []) {
  if (!fields.length) return "";
  if (fields.length === 1) return fields[0];
  return `${fields.slice(0, -1).join(", ")} và ${fields[fields.length - 1]}`;
}

async function assertDiagnosisReadyForCompletion(req, appointment) {
  const encounter = await Encounter.findOne({
    tenantId: req.user.tenantId,
    appointmentId: appointment._id,
  }).lean();

  if (!encounter) {
    throw new HttpError(
      409,
      "Chưa thể hoàn tất khám. Vui lòng cập nhật Mã ICD và Tên chẩn đoán trong Bệnh án trước."
    );
  }

  const medicalRecord = await MedicalRecord.findOne({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
  })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  const missingFields = getMissingDiagnosisFields(medicalRecord);
  if (missingFields.length) {
    throw new HttpError(
      409,
      `Chưa thể hoàn tất khám. Vui lòng cập nhật ${formatMissingDiagnosisFields(missingFields)} trong Bệnh án trước.`
    );
  }

  const labs = await LabResult.find({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
  }).lean();

  const incompleteLabs = labs.filter(
    (item) => ![LAB_STATUS.FINAL, LAB_STATUS.VERIFIED, LAB_STATUS.CANCELLED].includes(normalizeLabStatus(item.status, item))
  );
  if (incompleteLabs.length) {
    throw new HttpError(
      409,
      incompleteLabs.length === 1
        ? "Chua the hoan tat kham. Con 1 phieu xet nghiem chua hoan tat."
        : `Chua the hoan tat kham. Con ${incompleteLabs.length} phieu xet nghiem chua hoan tat.`
    );
  }

  return { encounter, medicalRecord };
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
    throw new HttpError(404, "Staff profile not found");
  }

  return profile;
}

async function getCurrentStaffContext(req) {
  const staffProfile = await getStaffProfileByUser(req);
  const capabilities = getStaffCapabilities(staffProfile.staffType);

  return {
    staffProfile,
    ...capabilities,
  };
}

function getVisibleDepartmentId(staffProfile = {}) {
  return staffProfile?.departmentId?._id || staffProfile?.departmentId || null;
}

function isSameObjectId(left, right) {
  if (!left || !right) return false;
  return String(left) === String(right);
}

function ensureSameDepartment(ctx, departmentId, message = "Dữ liệu không thuộc khoa hiện tại.") {
  const visibleDepartmentId = getVisibleDepartmentId(ctx.staffProfile);
  if (!visibleDepartmentId || !departmentId || isSameObjectId(visibleDepartmentId, departmentId)) {
    return;
  }
  throw new HttpError(404, message);
}

async function getDepartmentAppointmentIds(tenantId, departmentId) {
  if (!departmentId) return [];

  const items = await Appointment.find({
    tenantId,
    departmentId,
  })
    .select("_id")
    .lean();

  return items.map((item) => item._id);
}

async function getDepartmentEncounterIds(tenantId, departmentId) {
  if (!departmentId) return [];

  const items = await Encounter.find({
    tenantId,
    departmentId,
  })
    .select("_id")
    .lean();

  return items.map((item) => item._id);
}

function buildAssignedScheduleFilter(ctx, tenantId) {
  if (ctx.staffType === "NURSE") {
    return {
      tenantId,
      departmentId: getVisibleDepartmentId(ctx.staffProfile),
      isDeleted: { $ne: true },
    };
  }

  return {
    tenantId,
    staffId: ctx.staffProfile._id,
    isDeleted: { $ne: true },
  };
}

function buildAssignedAppointmentFilter(ctx, tenantId) {
  if (ctx.staffType === "NURSE") {
    return {
      tenantId,
      departmentId: getVisibleDepartmentId(ctx.staffProfile),
    };
  }

  return {
    tenantId,
    staffId: ctx.staffProfile._id,
  };
}

function canTransitionAppointmentStatus(staffType, currentStatus, nextStatus, appointment = null) {
  const role = normalizeStaffType(staffType);
  const current = String(currentStatus || "").trim().toUpperCase();
  const next = String(nextStatus || "").trim().toUpperCase();

  if (role === "NURSE") {
    if (next === "CONFIRMED") return ["PENDING"].includes(current);
    if (next === "CHECKED_IN") return ["PENDING", "CONFIRMED"].includes(current);
    if (next === "CANCELLED") return ["PENDING", "CONFIRMED"].includes(current);
    if (next === "NO_SHOW") return canMarkAppointmentNoShow(appointment);
    return false;
  }

  if (role === "DOCTOR") {
    if (next === "DONE") return ["CHECKED_IN"].includes(current);
    return false;
  }

  return false;
}

function assertCapability(ctx, allowed, message) {
  if (!allowed) throw new HttpError(403, message || "Bạn không có quyền thực hiện thao tác này.");
  return ctx;
}

async function mustAppointmentOfCurrentStaff(req, appointmentId) {
  if (!isValidObjectId(appointmentId)) throw new HttpError(400, "Invalid appointment id");

  const ctx = await getCurrentStaffContext(req);
  if (!ctx.canViewAssignedAppointments) {
    throw new HttpError(403, "Tài khoản hiện tại không thao tác trên lịch hẹn được phân công.");
  }
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    ...buildAssignedAppointmentFilter(ctx, req.user.tenantId),
  })
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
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

function pushGroupedItem(map, key, value) {
  if (!key) return;
  if (!map.has(key)) {
    map.set(key, []);
  }
  map.get(key).push(value);
}

const LAB_POPULATE_OPTIONS = [
  { path: "orderedByStaffId", select: "fullName specialties" },
  { path: "collectedByStaffId", select: "fullName specialties" },
  { path: "processingByStaffId", select: "fullName specialties" },
  { path: "resultEnteredByStaffId", select: "fullName specialties" },
  { path: "finalizedByStaffId", select: "fullName specialties" },
  { path: "verifiedByStaffId", select: "fullName specialties" },
  { path: "statusHistory.actorStaffId", select: "fullName specialties" },
];
const PRESCRIPTION_POPULATE_OPTIONS = [
  { path: "prescribedByStaffId", select: "fullName specialties" },
  { path: "sentToPharmacyByStaffId", select: "fullName specialties staffType" },
  { path: "reviewedByStaffId", select: "fullName specialties" },
  { path: "pricingQuotedByStaffId", select: "fullName specialties staffType" },
  { path: "dispensedByStaffId", select: "fullName specialties" },
  { path: "instructionConfirmedByStaffId", select: "fullName specialties" },
  { path: "counseledByStaffId", select: "fullName specialties staffType" },
  { path: "notPurchasedByStaffId", select: "fullName specialties staffType" },
  { path: "voidedByPharmacyStaffId", select: "fullName specialties staffType" },
];
const APPOINTMENT_WORKLIST_POPULATE = {
  path: "appointmentId",
  select: "bookingCode status slot scheduleId departmentId staffId createdAt",
  populate: [
    { path: "scheduleId", select: "date status" },
    { path: "departmentId", select: "name location phone" },
    { path: "staffId", select: "fullName specialties phone" },
  ],
};
const EDITABLE_PRESCRIPTION_STATUSES = ["DRAFT"];
const DRAFT_PRESCRIPTION_STATUSES = ["DRAFT", "SENT_TO_PHARMACY", "CANCELLED_BY_DOCTOR"];

function normalizeOptionalNumber(value, fieldName, { min = 0, defaultValue = null } = {}) {
  if (value === undefined || value === null || value === "") return defaultValue;

  const normalized = Number(value);
  if (!Number.isFinite(normalized) || normalized < min) {
    throw new HttpError(400, `${fieldName} is invalid`);
  }

  return normalized;
}

function normalizeCashierAdjustmentPayload(items = []) {
  if (!Array.isArray(items)) {
    throw new HttpError(400, "adjustments must be an array");
  }

  return items
    .map((item = {}, index) => {
      const amount = normalizeOptionalNumber(item.amount, `adjustments[${index}].amount`, {
        min: 0,
        defaultValue: 0,
      });
      if (!amount) return null;

      const title = String(item.title || "").trim();
      if (!title) {
        throw new HttpError(400, `adjustments[${index}].title is required`);
      }

      return {
        sourceKey: String(item.sourceKey || "").trim(),
        title,
        description: String(item.description || "").trim(),
        amount,
        category: String(item.category || "OTHER").trim().toUpperCase() || "OTHER",
        note: String(item.note || "").trim(),
      };
    })
    .filter(Boolean);
}

function normalizeClinicalStatusInput(value, allowed = DRAFT_PRESCRIPTION_STATUSES) {
  const raw = String(value || CLINICAL_PRESCRIPTION_STATUS.DRAFT).trim().toUpperCase();
  const mapped =
    raw === "ISSUED" || raw === "APPROVED"
      ? CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY
      : raw === "CANCELLED"
        ? CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR
        : raw;

  if (!allowed.includes(mapped)) {
    throw new HttpError(400, `Unsupported prescription status: ${mapped}`);
  }
  return mapped;
}

function getMedicationLookupKey(item = {}, index = 0) {
  const drugCode = String(item.drugCode || "").trim().toUpperCase();
  const drugName = String(item.drugName || "").trim().toUpperCase();

  if (drugCode) return `code:${drugCode}`;
  if (drugName) return `name:${drugName}`;
  return `index:${index}`;
}

function normalizePrescriptionMedication(item = {}, index = 0) {
  const drugCode = String(item.drugCode || "").trim();
  const drugName = String(item.drugName || "").trim();

  if (!drugCode && !drugName) return null;

  return {
    inventoryDrugId: item.inventoryDrugId || null,
    drugCode,
    drugName,
    category: String(item.category || "").trim(),
    ingredient: String(item.ingredient || "").trim(),
    usageInstructions: String(item.usageInstructions || "").trim(),
    dose: normalizeOptionalNumber(item.dose, `medications[${index}].dose`),
    unit: String(item.unit || "").trim(),
    frequency: String(item.frequency || "").trim(),
    days: normalizeOptionalNumber(item.days, `medications[${index}].days`),
    quantity: normalizeOptionalNumber(item.quantity, `medications[${index}].quantity`),
    note: String(item.note || "").trim(),
    quotedQty: null,
    quotedUnitPrice: null,
    quotedLineTotal: null,
    quotedAt: null,
    quotedByStaffId: null,
    dispensedQty: 0,
    stockDeductedQty: 0,
    stockAfterDispense: null,
    dispenseNote: "",
    dispensedUnitPriceSnapshot: null,
    dispensedLineTotal: null,
  };
}

function normalizePrescriptionPayload(body = {}) {
  const medications = Array.isArray(body.medications)
    ? body.medications.map(normalizePrescriptionMedication).filter(Boolean)
    : [];
  const clinicalStatus = normalizeClinicalStatusInput(body.clinicalStatus || body.status, [
    CLINICAL_PRESCRIPTION_STATUS.DRAFT,
    CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY,
    CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR,
  ]);

  if (clinicalStatus !== CLINICAL_PRESCRIPTION_STATUS.DRAFT && medications.length === 0) {
    throw new HttpError(400, "Prescription must contain at least one medication.");
  }

  return {
    appointmentId: String(body.appointmentId || "").trim(),
    patientId: String(body.patientId || "").trim(),
    clinicalStatus,
    medications,
  };
}

function normalizeReviewPayload(body = {}) {
  return {
    reviewNote: String(body.reviewNote || "").trim(),
    counselingNote: String(body.counselingNote || "").trim(),
  };
}

function normalizeDispensePayload(body = {}) {
  const medications = Array.isArray(body.medications)
    ? body.medications.map((item = {}, index) => ({
        drugCode: String(item.drugCode || "").trim(),
        drugName: String(item.drugName || "").trim(),
        dispensedQty: normalizeOptionalNumber(item.dispensedQty, `medications[${index}].dispensedQty`, {
          min: 0,
          defaultValue: 0,
        }),
        dispenseNote: String(item.dispenseNote || "").trim(),
        dispensedUnitPriceSnapshot: normalizeOptionalNumber(
          item.dispensedUnitPriceSnapshot,
          `medications[${index}].dispensedUnitPriceSnapshot`,
          { min: 0, defaultValue: null }
        ),
      }))
    : [];

  return {
    medications,
    instructionNote: String(body.instructionNote || "").trim(),
    instructionConfirmed: Boolean(body.instructionConfirmed),
    counselingNote: String(body.counselingNote || "").trim(),
  };
}

function normalizePharmacyTerminalPayload(body = {}) {
  return {
    reason: String(body.reason || "").trim(),
  };
}

function isMedicationFulfilled(item = {}) {
  const prescribedQty = item.quantity ?? null;
  const dispensedQty = item.dispensedQty ?? 0;

  if (prescribedQty !== null && prescribedQty > 0) {
    return dispensedQty >= prescribedQty;
  }

  return dispensedQty > 0;
}

function resolveDispensingStatus(medications = []) {
  const anyDispensed = medications.some((item) => (item.dispensedQty || 0) > 0);
  if (!anyDispensed) return "NOT_DISPENSED";

  const relevantItems = medications.filter((item) => (item.quantity ?? 0) > 0 || (item.dispensedQty || 0) > 0);
  const fulfilled = relevantItems.length > 0 && relevantItems.every(isMedicationFulfilled);
  return fulfilled ? "DISPENSED" : "PARTIALLY_DISPENSED";
}

function buildStockLookupQuery(medications = []) {
  const codes = [...new Set(medications.map((item) => String(item.drugCode || "").trim()).filter(Boolean))];
  const names = [...new Set(medications.map((item) => String(item.drugName || "").trim()).filter(Boolean))];
  const or = [];

  if (codes.length) or.push({ drugCode: { $in: codes } });
  if (names.length) or.push({ drugName: { $in: names } });

  return or.length ? { $or: or } : null;
}

async function attachCurrentStockToPrescriptions(tenantId, prescriptions = []) {
  const medications = prescriptions.flatMap((item) => item.medications || []);
  const stockQuery = buildStockLookupQuery(medications);
  if (!stockQuery) return prescriptions;

  const [inventoryItems, legacyStocks] = await Promise.all([
    DrugInventory.find({ tenantId, ...stockQuery, deletedAt: null }).lean(),
    MedicationStock.find({ tenantId, ...stockQuery }).lean(),
  ]);
  const stockMap = new Map();

  inventoryItems.forEach((item) => {
    if (item.drugCode) {
      stockMap.set(`code:${String(item.drugCode).trim().toUpperCase()}`, item);
    }
    if (item.drugName) {
      stockMap.set(`name:${String(item.drugName).trim().toUpperCase()}`, item);
    }
  });

  legacyStocks.forEach((item) => {
    if (item.drugCode && !stockMap.has(`code:${String(item.drugCode).trim().toUpperCase()}`)) {
      stockMap.set(`code:${String(item.drugCode).trim().toUpperCase()}`, item);
    }
    if (item.drugName && !stockMap.has(`name:${String(item.drugName).trim().toUpperCase()}`)) {
      stockMap.set(`name:${String(item.drugName).trim().toUpperCase()}`, item);
    }
  });

  return prescriptions.map((prescription) => ({
    ...prescription,
    clinicalStatus: getClinicalPrescriptionStatus(prescription),
    pharmacyFulfillmentStatus: getPharmacyFulfillmentStatus(prescription),
    status: toLegacyPrescriptionStatus(prescription),
    dispensingStatus: toLegacyDispensingStatus(prescription),
    medications: (prescription.medications || []).map((medication, index) => {
      const stock = stockMap.get(getMedicationLookupKey(medication, index));
      return {
        ...medication,
        currentStock: stock?.quantity ?? stock?.quantityOnHand ?? null,
        currentSellingPrice: stock?.sellingPrice ?? null,
        category: medication.category || stock?.category || "",
        ingredient: medication.ingredient || stock?.ingredient || "",
        usageInstructions: medication.usageInstructions || stock?.usageInstructions || "",
      };
    }),
  }));
}

async function mustPrescriptionByTenant(req, prescriptionId) {
  if (!isValidObjectId(prescriptionId)) throw new HttpError(400, "Invalid prescription id");

  const item = await Prescription.findOne({
    _id: prescriptionId,
    tenantId: req.user.tenantId,
  });

  if (!item) throw new HttpError(404, "Prescription not found");
  return item;
}

async function mustPrescriptionOfCurrentStaff(req, prescriptionId) {
  const ctx = await getCurrentStaffContext(req);
  const item = await mustPrescriptionByTenant(req, prescriptionId);

  if (ctx.staffType === "PHARMACIST") {
    return { ...ctx, item, encounter: null };
  }

  const encounter = item.encounterId
    ? await Encounter.findOne({
        _id: item.encounterId,
        tenantId: req.user.tenantId,
      }).lean()
    : null;

  if (!encounter) {
    throw new HttpError(404, "Prescription not found for current staff");
  }

  if (ctx.canViewAssignedAppointments) {
    const appointment = encounter.appointmentId
      ? await Appointment.findOne({
          _id: encounter.appointmentId,
          ...buildAssignedAppointmentFilter(ctx, req.user.tenantId),
        }).lean()
      : null;

    if (!appointment) {
      throw new HttpError(404, "Prescription not found for current staff");
    }
  } else {
    ensureSameDepartment(ctx, encounter.departmentId, "Prescription not found for current staff");
  }

  return { ...ctx, item, encounter };
}

function syncLegacyPrescriptionFields(item) {
  if (!item) return item;
  item.status = toLegacyPrescriptionStatus(item);
  item.dispensingStatus = toLegacyDispensingStatus(item);
  return item;
}

async function getPrescriptionAppointmentContext(tenantId, prescription) {
  if (!prescription?.encounterId) {
    return { encounter: null, appointment: null };
  }

  const encounter = await Encounter.findOne({
    _id: prescription.encounterId,
    tenantId,
  }).lean();

  if (!encounter?.appointmentId) {
    return { encounter, appointment: null };
  }

  const appointment = await Appointment.findOne({
    _id: encounter.appointmentId,
    tenantId,
  })
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
    .populate("scheduleId", "date status")
    .lean();

  return { encounter, appointment };
}

async function savePrescriptionAndRespond(req, res, item, statusCode = 200, billingContext = null, afterSave = null) {
  syncLegacyPrescriptionFields(item);
  await item.save();
  if (billingContext?.appointmentId) {
    await syncPrescriptionBilling({
      tenantId: req.user.tenantId,
      patientId: item.patientId,
      appointmentId: billingContext.appointmentId,
      encounterId: item.encounterId,
      prescription: item,
    });
  }
  if (afterSave) {
    await afterSave(item);
  }
  const populated = await Prescription.findById(item._id).populate(PRESCRIPTION_POPULATE_OPTIONS).lean();
  const [decorated] = await attachCurrentStockToPrescriptions(req.user.tenantId, populated ? [populated] : []);
  res.status(statusCode).json({ item: decorated || populated || item });
}

function normalizeDrugInventoryPayload(body = {}, { partial = false } = {}) {
  const payload = {
    drugCode: String(body.drugCode || "").trim().toUpperCase(),
    drugName: String(body.drugName || "").trim(),
    purchasePrice: normalizeOptionalNumber(body.purchasePrice, "purchasePrice", { min: 0, defaultValue: 0 }),
    sellingPrice: normalizeOptionalNumber(body.sellingPrice, "sellingPrice", { min: 0, defaultValue: 0 }),
    quantity: normalizeOptionalNumber(body.quantity, "quantity", { min: 0, defaultValue: 0 }),
    origin: String(body.origin || "").trim(),
    manufacturer: String(body.manufacturer || "").trim(),
    ingredient: String(body.ingredient || "").trim(),
    manufactureDate: body.manufactureDate ? new Date(body.manufactureDate) : null,
    usageInstructions: String(body.usageInstructions || "").trim(),
    category: String(body.category || "").trim(),
    isActive: body.isActive !== false,
  };

  if (!partial) {
    if (!payload.drugCode) throw new HttpError(400, "drugCode is required");
    if (!payload.drugName) throw new HttpError(400, "drugName is required");
  }

  return payload;
}

async function syncLegacyMedicationStockFromInventory(tenantId, inventoryItem, staffId, now = new Date()) {
  if (!inventoryItem?.drugCode && !inventoryItem?.drugName) return null;

  const filter = inventoryItem.drugCode
    ? { tenantId, drugCode: inventoryItem.drugCode }
    : { tenantId, drugCode: "", drugName: inventoryItem.drugName };

  let stock = await MedicationStock.findOne(filter);
  if (!stock) {
    stock = new MedicationStock({
      ...filter,
      drugName: inventoryItem.drugName || inventoryItem.drugCode || "Thuoc",
      unit: "",
      quantityOnHand: 0,
    });
  }

  stock.drugName = inventoryItem.drugName || stock.drugName;
  stock.quantityOnHand = Number(inventoryItem.quantity || 0);
  stock.updatedByStaffId = staffId || null;
  stock.updatedAt = now;
  await stock.save();
  return stock;
}

async function findDrugInventoryForMedication(tenantId, medication = {}) {
  if (medication.inventoryDrugId && isValidObjectId(medication.inventoryDrugId)) {
    return DrugInventory.findOne({
      _id: medication.inventoryDrugId,
      tenantId,
      deletedAt: null,
    });
  }

  const drugCode = String(medication.drugCode || "").trim().toUpperCase();
  const drugName = String(medication.drugName || "").trim();

  if (drugCode) {
    return DrugInventory.findOne({ tenantId, drugCode, deletedAt: null });
  }

  if (drugName) {
    return DrugInventory.findOne({ tenantId, drugName, deletedAt: null });
  }

  return null;
}

function resolvePharmacyStatusFromMedications(medications = []) {
  const anyDispensed = medications.some((item) => Number(item.dispensedQty || 0) > 0);
  if (!anyDispensed) {
    return PHARMACY_FULFILLMENT_STATUS.READY_TO_DISPENSE;
  }

  const allFulfilled = medications.every((item) => {
    const prescribedQty = Number(item.quantity || 0);
    const dispensedQty = Number(item.dispensedQty || 0);
    if (!prescribedQty) return dispensedQty > 0;
    return dispensedQty >= prescribedQty;
  });

  return allFulfilled
    ? PHARMACY_FULFILLMENT_STATUS.DISPENSED
    : PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED;
}

async function closeAppointmentWorkflows({ tenantId, appointment, staffProfile, reason }) {
  if (!appointment?._id) return;

  const encounter = await Encounter.findOne({
    tenantId,
    appointmentId: appointment._id,
  }).lean();

  if (!encounter?._id) return;

  const [labs, prescriptions] = await Promise.all([
    LabResult.find({ tenantId, encounterId: encounter._id }),
    Prescription.find({ tenantId, encounterId: encounter._id }),
  ]);

  for (const lab of labs) {
    const currentStatus = normalizeLabStatus(lab.status, lab);
    if ([LAB_STATUS.FINAL, LAB_STATUS.VERIFIED, LAB_STATUS.CANCELLED].includes(currentStatus)) {
      continue;
    }

    transitionLabStatus(lab, LAB_ACTION.CANCEL, staffProfile, { note: reason });
    await lab.save();
    await syncLabBilling({
      tenantId,
      patientId: lab.patientId,
      appointmentId: appointment._id,
      encounterId: encounter._id,
      lab,
    });
  }

  for (const prescription of prescriptions) {
    const prescriptionStatus = getClinicalPrescriptionStatus(prescription);
    const dispensingStatus = getPharmacyFulfillmentStatus(prescription);

    if (
      prescriptionStatus === CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR ||
      [PHARMACY_FULFILLMENT_STATUS.DISPENSED, PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED].includes(dispensingStatus)
    ) {
      continue;
    }

    prescription.clinicalStatus = CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR;
    prescription.pharmacyFulfillmentStatus = PHARMACY_FULFILLMENT_STATUS.VOIDED_BY_PHARMACY;
    prescription.voidedByPharmacyAt = new Date();
    prescription.voidedByPharmacyStaffId = staffProfile?._id || null;
    prescription.voidedByPharmacyReason = reason || "Appointment workflow closed";
    syncLegacyPrescriptionFields(prescription);
    await prescription.save();
    await syncPrescriptionBilling({
      tenantId,
      patientId: prescription.patientId,
      appointmentId: appointment._id,
      encounterId: encounter._id,
      prescription,
    });
  }
}

function sortLabsByWorkflowDate(items = []) {
  return [...items].sort((left, right) => {
    const leftTime = getLabSortDate(left) ? new Date(getLabSortDate(left)).getTime() : 0;
    const rightTime = getLabSortDate(right) ? new Date(getLabSortDate(right)).getTime() : 0;
    if (rightTime !== leftTime) return rightTime - leftTime;
    return String(right._id || "").localeCompare(String(left._id || ""));
  });
}

async function getDecoratedEncounterLabs(tenantId, encounterId) {
  if (!encounterId) return [];
  const items = await LabResult.find({ tenantId, encounterId }).populate(LAB_POPULATE_OPTIONS).lean();
  return sortLabsByWorkflowDate(items.map((item) => decorateLabResult(item)));
}

async function getLabWorklistQuery(ctx, tenantId) {
  if (!ctx.canManageLabs) {
    throw new HttpError(403, "Tài khoản hiện tại không có quyền xem worklist xét nghiệm.");
  }

  if (ctx.canViewAssignedAppointments) {
    const appointmentIds = await Appointment.find({
      tenantId,
      staffId: ctx.staffProfile._id,
    })
      .select("_id")
      .lean();

    return {
      tenantId,
      appointmentId: { $in: appointmentIds.map((item) => item._id) },
    };
  }

  const departmentId = getVisibleDepartmentId(ctx.staffProfile);
  const appointmentIds = await getDepartmentAppointmentIds(tenantId, departmentId);

  return {
    tenantId,
    $or: [
      { departmentId },
      { appointmentId: { $in: appointmentIds } },
    ],
    status: { $in: [LAB_STATUS.ORDERED, LAB_STATUS.COLLECTED, LAB_STATUS.PROCESSING, LAB_STATUS.RESULT_ENTERED, LAB_STATUS.FINAL] },
  };
}

async function attachPrescriptionWorklistContext(tenantId, prescriptions = []) {
  if (!prescriptions.length) return [];

  const encounterIds = prescriptions.map((item) => item.encounterId).filter(Boolean);
  const encounters = await Encounter.find({
    tenantId,
    _id: { $in: encounterIds },
  })
    .select("_id appointmentId")
    .lean();

  const encounterMap = new Map(encounters.map((item) => [String(item._id), item]));
  const appointmentIds = encounters.map((item) => item.appointmentId).filter(Boolean);
  const appointments = await Appointment.find({
    tenantId,
    _id: { $in: appointmentIds },
  })
    .populate("scheduleId", "date status")
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .lean();

  const appointmentMap = new Map(appointments.map((item) => [String(item._id), item]));
  const withStock = await attachCurrentStockToPrescriptions(tenantId, prescriptions);

  return withStock.map((item) => {
    const encounter = encounterMap.get(String(item.encounterId || ""));
    const appointment = encounter?.appointmentId
      ? appointmentMap.get(String(encounter.appointmentId))
      : null;

    return {
      ...item,
      appointment,
    };
  });
}

async function buildPaymentVisitContext(tenantId, payments = []) {
  const appointmentIds = payments
    .map((item) => item.appointmentId?._id || item.appointmentId || null)
    .filter(Boolean);

  if (!appointmentIds.length) {
    return {
      encounterByAppointment: new Map(),
      medicalRecordByEncounter: new Map(),
      labsByEncounter: new Map(),
      prescriptionsByEncounter: new Map(),
    };
  }

  const encounters = await Encounter.find({
    tenantId,
    appointmentId: { $in: appointmentIds },
  })
    .sort({ encounterAt: -1, _id: -1 })
    .lean();

  const encounterByAppointment = new Map(encounters.map((item) => [String(item.appointmentId), item]));
  const encounterIds = encounters.map((item) => item._id);

  const [medicalRecords, labs, prescriptions] = await Promise.all([
    encounterIds.length
      ? MedicalRecord.find({
          tenantId,
          encounterId: { $in: encounterIds },
        })
          .sort({ updatedAt: -1, _id: -1 })
          .lean()
      : [],
    encounterIds.length
      ? LabResult.find({
          tenantId,
          encounterId: { $in: encounterIds },
        })
          .sort({ updatedAt: -1, _id: -1 })
          .lean()
      : [],
    encounterIds.length
      ? Prescription.find({
          tenantId,
          encounterId: { $in: encounterIds },
        })
          .populate(PRESCRIPTION_POPULATE_OPTIONS)
          .sort({ createdAt: -1, _id: -1 })
          .lean()
      : [],
  ]);

  const medicalRecordByEncounter = new Map();
  medicalRecords.forEach((item) => {
    const key = String(item.encounterId || "");
    if (key && !medicalRecordByEncounter.has(key)) {
      medicalRecordByEncounter.set(key, item);
    }
  });

  const labsByEncounter = new Map();
  labs
    .map((item) => decorateLabResult(item))
    .forEach((item) => {
      pushGroupedItem(labsByEncounter, String(item.encounterId || ""), item);
    });

  const prescriptionsByEncounter = new Map();
  prescriptions.forEach((item) => {
    pushGroupedItem(prescriptionsByEncounter, String(item.encounterId || ""), item);
  });

  return {
    encounterByAppointment,
    medicalRecordByEncounter,
    labsByEncounter,
    prescriptionsByEncounter,
  };
}

async function mustLabOfCurrentStaff(req, labId) {
  if (!isValidObjectId(labId)) throw new HttpError(400, "Invalid lab id");

  const ctx = await getCurrentStaffContext(req);
  const lab = await LabResult.findOne({ _id: labId, tenantId: req.user.tenantId });
  if (!lab) throw new HttpError(404, "Lab result not found");

  let encounter = null;
  if (lab.encounterId) {
    const encounterFilter = {
      _id: lab.encounterId,
      tenantId: req.user.tenantId,
    };
    if (ctx.canViewAssignedAppointments) {
      encounterFilter.staffId = ctx.staffProfile._id;
    }
    encounter = await Encounter.findOne(encounterFilter);
  }

  const appointmentId = lab.appointmentId || encounter?.appointmentId;
  let appointment = null;
  if (appointmentId) {
    const appointmentFilter = {
      _id: appointmentId,
      tenantId: req.user.tenantId,
    };
    if (ctx.canViewAssignedAppointments) {
      appointmentFilter.staffId = ctx.staffProfile._id;
    }
    appointment = await Appointment.findOne(appointmentFilter)
      .populate("patientId", PATIENT_SUMMARY_POPULATE)
      .populate("departmentId", "name location phone")
      .populate("scheduleId", "date slots status")
      .lean();
  }

  if (!ctx.canViewAssignedAppointments && !appointment) {
    appointment = appointmentId
      ? await Appointment.findOne({
          _id: appointmentId,
          tenantId: req.user.tenantId,
        })
          .populate("patientId", PATIENT_SUMMARY_POPULATE)
          .populate("departmentId", "name location phone")
          .populate("scheduleId", "date slots status")
          .lean()
      : null;
  }

  if (!appointment) {
    throw new HttpError(404, "Lab result not found for current staff");
  }

  if (!ctx.canViewAssignedAppointments) {
    ensureSameDepartment(
      ctx,
      appointment.departmentId?._id || appointment.departmentId || lab.departmentId || encounter?.departmentId || null,
      "Lab result not found for current staff"
    );
  }

  if (!encounter) {
    encounter = await ensureEncounterForAppointment(req, appointment, ctx.staffProfile);
    lab.encounterId = encounter._id;
  }

  if (!lab.appointmentId) {
    lab.appointmentId = appointment._id;
  }

  return {
    ...ctx,
    lab,
    encounter,
    appointment,
  };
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
          identityDocument: item.patientId.identityDocument,
          healthInsurance: item.patientId.healthInsurance,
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
      ...profile,
      staffLabel: ctx.label,
      permissions: {
        canFinalizeVisit: ctx.canFinalizeVisit,
        canPrescribe: ctx.canPrescribe,
        canApprovePrescriptions: ctx.canApprovePrescriptions,
        canDispensePrescriptions: ctx.canDispensePrescriptions,
        canManageDrugInventory: ctx.canManageDrugInventory,
        canEditDiagnosis: ctx.canEditDiagnosis,
        canManageLabs: ctx.canManageLabs,
        canTakeIntake: ctx.canTakeIntake,
        canOrderLabs: ctx.canOrderLabs,
        canCollectLabs: ctx.canCollectLabs,
        canProcessLabs: ctx.canProcessLabs,
        canEnterLabResults: ctx.canEnterLabResults,
        canFinalizeLabResults: ctx.canFinalizeLabResults,
        canVerifyLabResults: ctx.canVerifyLabResults,
        canManagePayments: ctx.canManagePayments,
        canViewAssignedAppointments: ctx.canViewAssignedAppointments,
        canAccessPrescriptions: ctx.canAccessPrescriptions,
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
  if (!ctx.canViewAssignedAppointments) {
    res.json({ items: [] });
    return;
  }
  const items = await Schedule.find(buildAssignedScheduleFilter(ctx, req.user.tenantId))
    .populate("departmentId", "name location phone")
    .sort({ date: -1, _id: -1 })
    .lean();
  const now = new Date();

  const visibleItems = items
    .filter((item) => !isScheduleFromPreviousMonth(item, now))
    .map((item) => decorateScheduleWithRuntime(item, now));

  res.json({
    items: visibleItems.map((item) => ({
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
  if (!ctx.canViewAssignedAppointments) {
    res.json({ items: [] });
    return;
  }
  const items = await Appointment.find(buildAssignedAppointmentFilter(ctx, req.user.tenantId))
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items: items.map(mapAppointment) });
});

const getLabWorklist = asyncHandler(async (req, res) => {
  const ctx = await getCurrentStaffContext(req);
  const query = await getLabWorklistQuery(ctx, req.user.tenantId);

  const items = await LabResult.find(query)
    .populate(LAB_POPULATE_OPTIONS)
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
    .populate(APPOINTMENT_WORKLIST_POPULATE)
    .sort({ orderedAt: -1, createdAt: -1, _id: -1 })
    .lean();

  res.json({
    items: sortLabsByWorkflowDate(
      items
        .filter((item) => shouldIncludeAppointmentLinkedItem(item.appointmentId))
        .map((item) => decorateLabResult(item))
    ),
  });
});

const getPrescriptionWorklist = asyncHandler(async (req, res) => {
  const ctx = await getCurrentStaffContext(req);
  assertCapability(ctx, ctx.canAccessPrescriptions, "Tài khoản hiện tại không có quyền xem worklist đơn thuốc.");

  const prescriptionQuery = { tenantId: req.user.tenantId };
  if (ctx.staffType === "PHARMACIST") {
    prescriptionQuery.clinicalStatus = { $ne: CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR };
  } else if (ctx.canViewAssignedAppointments) {
    const encounters = await Encounter.find({
      tenantId: req.user.tenantId,
      staffId: ctx.staffProfile._id,
    })
      .select("_id")
      .lean();
    prescriptionQuery.encounterId = { $in: encounters.map((item) => item._id) };
  } else {
    const encounterIds = await getDepartmentEncounterIds(req.user.tenantId, getVisibleDepartmentId(ctx.staffProfile));
    prescriptionQuery.encounterId = { $in: encounterIds };
  }

  const items = await Prescription.find(prescriptionQuery)
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
    .populate(PRESCRIPTION_POPULATE_OPTIONS)
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  const decoratedItems = await attachPrescriptionWorklistContext(req.user.tenantId, items);

  res.json({
    items: decoratedItems.filter((item) => ctx.staffType === "PHARMACIST" || shouldIncludeAppointmentLinkedItem(item.appointment)),
  });
});

const getPaymentWorklist = asyncHandler(async (req, res) => {
  const ctx = await getCurrentStaffContext(req);
  assertCapability(ctx, ctx.canManagePayments, "Tài khoản hiện tại không có quyền xem công việc thu ngân.");

  const appointmentIds = await getDepartmentAppointmentIds(req.user.tenantId, getVisibleDepartmentId(ctx.staffProfile));

  const rawItems = await Payment.find({
    tenantId: req.user.tenantId,
    appointmentId: { $in: appointmentIds },
    status: { $ne: "VOID" },
  })
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
    .populate(APPOINTMENT_WORKLIST_POPULATE)
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  const visibleItems = rawItems.filter((item) => shouldIncludeAppointmentLinkedItem(item.appointmentId));
  const paymentContext = await buildPaymentVisitContext(req.user.tenantId, visibleItems);

  const decorated = visibleItems
    .map((item) => {
      const invoice = serializeInvoice(item);
      const appointmentId = String(item.appointmentId?._id || item.appointmentId || "");
      const encounter = paymentContext.encounterByAppointment.get(appointmentId) || null;
      const encounterKey = String(encounter?._id || "");
      const prescriptions = paymentContext.prescriptionsByEncounter.get(encounterKey) || [];
      const appointmentStatus = String(item.appointmentId?.status || "").toUpperCase();
      const hasOpenPharmacyPrescription = prescriptions.some((prescription) => {
        const clinicalStatus = getClinicalPrescriptionStatus(prescription);
        const pharmacyStatus = getPharmacyFulfillmentStatus(prescription);
        if (clinicalStatus !== CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY) {
          return false;
        }

        return ![
          PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED,
          PHARMACY_FULFILLMENT_STATUS.DISPENSED,
          PHARMACY_FULFILLMENT_STATUS.NOT_PURCHASED,
          PHARMACY_FULFILLMENT_STATUS.VOIDED_BY_PHARMACY,
        ].includes(pharmacyStatus);
      });
      const readyForCashier =
        appointmentStatus === "DONE" &&
        Number(invoice.balanceDue || 0) > 0 &&
        Number(invoice.depositDue || 0) === 0 &&
        !hasOpenPharmacyPrescription;
      const cashierBlockedReason =
        appointmentStatus !== "DONE"
          ? "Ca khám chưa hoàn tất, thu ngân chưa thể thu tiền."
          : hasOpenPharmacyPrescription
            ? "Don thuoc dang cho nha thuoc xu ly, chua the chot hoa don cuoi."
            : Number(invoice.depositDue || 0) > 0
              ? "Khoan dat coc chua duoc thanh toan."
              : Number(invoice.balanceDue || 0) <= 0
                ? "Khong con khoan can thu."
                : "";

      return {
        ...invoice,
        patient: item.patientId || null,
        appointment: item.appointmentId || null,
        encounter,
        medicalRecord: paymentContext.medicalRecordByEncounter.get(encounterKey) || null,
        labs: paymentContext.labsByEncounter.get(encounterKey) || [],
        prescriptions,
        readyForCashier,
        cashierBlockedReason,
      };
    })
    .sort((left, right) => {
      if (Number(right.readyForCashier) !== Number(left.readyForCashier)) {
        return Number(right.readyForCashier) - Number(left.readyForCashier);
      }

      const leftTime = new Date(left.updatedAt || left.createdAt || 0).getTime();
      const rightTime = new Date(right.updatedAt || right.createdAt || 0).getTime();
      return rightTime - leftTime;
    });

  res.json({
    items: decorated,
  });
});

const getAppointmentContext = asyncHandler(async (req, res) => {
  const { appointment, staffType } = await mustAppointmentOfCurrentStaff(req, req.params.id);

  const encounter = await Encounter.findOne({
    tenantId: req.user.tenantId,
    appointmentId: appointment._id,
  }).lean();

  const [medicalRecord, labs, rawPrescriptions] = await Promise.all([
    encounter
      ? MedicalRecord.findOne({ tenantId: req.user.tenantId, encounterId: encounter._id }).sort({ updatedAt: -1 }).lean()
      : null,
    encounter ? getDecoratedEncounterLabs(req.user.tenantId, encounter._id) : [],
    encounter
      ? Prescription.find({ tenantId: req.user.tenantId, encounterId: encounter._id })
          .populate(PRESCRIPTION_POPULATE_OPTIONS)
          .sort({ createdAt: -1, _id: -1 })
          .lean()
      : [],
  ]);
  const prescriptions = await attachCurrentStockToPrescriptions(req.user.tenantId, rawPrescriptions);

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
  const { staffProfile, appointment } = await mustAppointmentOfCurrentStaff(req, req.params.id);
  const staffType = normalizeStaffType(staffProfile.staffType);
  const actorRole = normalizeAppointmentStatus(staffProfile?.staffType) || "STAFF";

  const status = String(req.body?.status || "").trim().toUpperCase();
  if (!canTransitionAppointmentStatus(staffType, appointment.status, status, appointment)) {
    throw new HttpError(403, "Invalid appointment status");
  }

  if (status === "DONE") {
    await assertDiagnosisReadyForCompletion(req, appointment);
  }

  const nextStatusPatch = { status };
  if (status === "CANCELLED") {
    nextStatusPatch.cancelledAt = new Date();
    nextStatusPatch.cancelledByRole = actorRole;
    nextStatusPatch.noShowReportedAt = null;
    nextStatusPatch.noShowReportedByRole = "";
  } else if (status === "NO_SHOW") {
    nextStatusPatch.noShowReportedAt = new Date();
    nextStatusPatch.noShowReportedByRole = actorRole;
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: req.params.id, ...buildAssignedAppointmentFilter({ staffProfile, staffType: normalizeStaffType(staffProfile.staffType) }, req.user.tenantId) },
    { $set: nextStatusPatch },
    { new: true }
  )
    .populate("patientId", PATIENT_SUMMARY_POPULATE)
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .lean();

  if (!updated) throw new HttpError(404, "Appointment not found for current staff");

  if (["CHECKED_IN", "DONE"].includes(status)) {
    const encounter = await ensureEncounterForAppointment(req, updated, staffProfile);
    await Encounter.findByIdAndUpdate(encounter._id, {
      $set: { status: status === "DONE" ? "FINISHED" : "IN_PROGRESS" },
    });
    await syncAppointmentBilling({
      tenantId: req.user.tenantId,
      patientId: updated.patientId?._id || updated.patientId,
      appointmentId: updated._id,
      encounterId: encounter._id,
      appointmentLabel: `${updated.scheduleId?.date || ""} ${updated.slot?.startTime || ""}-${updated.slot?.endTime || ""}`.trim(),
    });
  }

  if (["CANCELLED", "NO_SHOW"].includes(status) && normalizeAppointmentStatus(appointment.status) !== status) {
    if (["CANCELLED", "NO_SHOW"].includes(status) && updated.scheduleId?._id && updated.slot?.startTime && updated.slot?.endTime) {
      await Schedule.updateOne(
        { _id: updated.scheduleId._id, tenantId: req.user.tenantId },
        { $inc: { "slots.$[elem].bookedCount": -1 } },
        {
          arrayFilters: [
            {
              "elem.startTime": updated.slot.startTime,
              "elem.endTime": updated.slot.endTime,
              "elem.bookedCount": { $gt: 0 },
            },
          ],
        }
      );
    }

    await closeAppointmentWorkflows({
      tenantId: req.user.tenantId,
      appointment: updated,
      staffProfile,
      reason: status === "NO_SHOW" ? "Appointment marked as no-show" : "Appointment cancelled by staff",
    });

    await cancelAppointmentInvoice({
      tenantId: req.user.tenantId,
      appointmentId: updated._id,
      reason: status === "NO_SHOW" ? "Appointment marked as no-show" : "Staff cancelled appointment",
    });

    if (status === "CANCELLED") {
      await createAppointmentCancelledNotification({
        tenantId: req.user.tenantId,
        patient: updated.patientId,
        appointment: updated,
        schedule: updated.scheduleId,
        department: updated.departmentId,
        staff: { _id: staffProfile._id, fullName: staffProfile.fullName },
        actorLabel: staffProfile.fullName || "Nhan vien y te",
      });
    }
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
  assertAppointmentOperational(ctx.appointment, "Cannot update medical record for cancelled or no-show appointment.");

  if (String(ctx.appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, ctx.appointment, ctx.staffProfile);
  const existingRecord = await MedicalRecord.findOne({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
  }).lean();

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
    attachments: Array.isArray(attachments) ? attachments : [],
    revision: Number(existingRecord?.revision || 0) + 1,
    updatedBy: req.user.id,
    updatedAt: new Date(),
  };

  if (ctx.canEditDiagnosis) {
    updateData.diagnosis = {
      code: String(diagnosis?.code || "").trim(),
      name: String(diagnosis?.name || "").trim(),
    };
  }

  const setOnInsertData = {
    createdBy: req.user.id,
  };

  if (!ctx.canEditDiagnosis) {
    setOnInsertData.diagnosis = {
      code: "",
      name: "",
    };
  }

  let item = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const medicalRecordCode =
      existingRecord?.medicalRecordCode ||
      (await generateMedicalRecordCode({
        tenantId: req.user.tenantId,
        patientId,
        patientCode: ctx.appointment.patientId?.patientCode,
      }));

    try {
      item = await MedicalRecord.findOneAndUpdate(
        { tenantId: req.user.tenantId, encounterId: encounter._id },
        {
          $set: {
            ...updateData,
            medicalRecordCode,
          },
          $setOnInsert: setOnInsertData,
        },
        { upsert: true, new: true }
      ).lean();
      break;
    } catch (error) {
      if (existingRecord || error?.code !== 11000 || !String(error.message || "").includes("medicalRecordCode")) {
        throw error;
      }
    }
  }

  if (!item) {
    throw new HttpError(500, "Unable to generate medicalRecordCode");
  }

  await createMedicalRecordAuditLog({
    req,
    appointment: ctx.appointment,
    encounter,
    staffProfile: ctx.staffProfile,
    previousRecord: existingRecord,
    currentRecord: item,
  });

  res.json({ item });
});

function normalizeLabOrderPayload(body = {}) {
  const orderName = String(body.orderName || "").trim();
  const testGroup = String(body.testGroup || "").trim();
  const patientId = String(body.patientId || "").trim();

  if (!patientId) throw new HttpError(400, "patientId is required");
  if (!orderName && !testGroup && !body.testCatalog) {
    throw new HttpError(400, "orderName or testGroup is required");
  }

  return {
    appointmentId: String(body.appointmentId || "").trim(),
    encounterId: String(body.encounterId || "").trim(),
    patientId,
    orderName,
    testGroup,
    testCatalog: body.testCatalog ?? null,
    note: String(body.note || "").trim(),
    indication: String(body.indication || "").trim(),
    clinicalNote: String(body.clinicalNote || "").trim(),
  };
}

function normalizeLabResultPayload(body = {}) {
  return {
    items: normalizeLabItems(body.items, {
      requireArray: true,
      requireAtLeastOne: true,
      enforceTestName: true,
    }),
    note: String(body.note || "").trim(),
    summary: String(body.summary || "").trim(),
    isAbnormal: body.isAbnormal,
  };
}

async function saveLabAndRespond(res, item, statusCode = 200, afterSave = null) {
  await item.save();
  const populated = await LabResult.findById(item._id).populate(LAB_POPULATE_OPTIONS).lean();
  const decorated = decorateLabResult(populated || item);
  await syncLabBilling({
    tenantId: decorated.tenantId,
    patientId: decorated.patientId,
    appointmentId: decorated.appointmentId,
    encounterId: decorated.encounterId,
    lab: decorated,
  });
  if (afterSave) {
    await afterSave(decorated);
  }
  res.status(statusCode).json({ item: decorated });
}

const createLabOrder = asyncHandler(async (req, res) => {
  const payload = normalizeLabOrderPayload(req.body || {});
  if (!payload.appointmentId) {
    throw new HttpError(400, "appointmentId is required");
  }

  const appointmentCtx = await mustAppointmentOfCurrentStaff(req, payload.appointmentId);
  const ctx = assertCapability(appointmentCtx, appointmentCtx.canOrderLabs, "Bạn không có quyền tạo chỉ định xét nghiệm.");
  assertAppointmentOperational(ctx.appointment, "Cannot order labs for cancelled or no-show appointment.");

  if (String(ctx.appointment.patientId._id) !== payload.patientId) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, ctx.appointment, ctx.staffProfile);
  if (payload.encounterId && String(encounter._id) !== payload.encounterId) {
    throw new HttpError(400, "encounterId does not match appointment context");
  }

  const item = new LabResult({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    appointmentId: ctx.appointment._id,
    departmentId: ctx.appointment.departmentId?._id || ctx.appointment.departmentId || null,
    patientId: payload.patientId,
    orderName: payload.orderName,
    testGroup: payload.testGroup,
    testCatalog: payload.testCatalog,
    note: payload.note,
    indication: payload.indication,
    clinicalNote: payload.clinicalNote,
    items: [],
    status: LAB_STATUS.ORDERED,
  });

  transitionLabStatus(item, LAB_ACTION.ORDER, ctx.staffProfile, { note: payload.note });
  await saveLabAndRespond(res, item, 201);
});

const collectLabSample = asyncHandler(async (req, res) => {
  const rawCtx = await mustLabOfCurrentStaff(req, req.params.id);
  const ctx = assertCapability(rawCtx, rawCtx.canCollectLabs, "Tài khoản hiện tại không có quyền thu mẫu.");
  const { lab, staffProfile } = ctx;
  transitionLabStatus(lab, LAB_ACTION.COLLECT, staffProfile, { note: req.body?.note });
  await saveLabAndRespond(res, lab);
});

const startLabProcessing = asyncHandler(async (req, res) => {
  const rawCtx = await mustLabOfCurrentStaff(req, req.params.id);
  const ctx = assertCapability(rawCtx, rawCtx.canProcessLabs, "Tài khoản hiện tại không có quyền xử lý xét nghiệm.");
  const { lab, staffProfile } = ctx;
  transitionLabStatus(lab, LAB_ACTION.START_PROCESSING, staffProfile, { note: req.body?.note });
  await saveLabAndRespond(res, lab);
});

const upsertLabResults = asyncHandler(async (req, res) => {
  const rawCtx = await mustLabOfCurrentStaff(req, req.params.id);
  const ctx = assertCapability(rawCtx, rawCtx.canEnterLabResults, "Tài khoản hiện tại không có quyền nhập kết quả xét nghiệm.");
  const { lab, staffProfile } = ctx;
  const payload = normalizeLabResultPayload(req.body || {});
  transitionLabStatus(lab, LAB_ACTION.ENTER_RESULTS, staffProfile, payload);
  await saveLabAndRespond(res, lab);
});

const finalizeLabResult = asyncHandler(async (req, res) => {
  const rawCtx = await mustLabOfCurrentStaff(req, req.params.id);
  const ctx = assertCapability(rawCtx, rawCtx.canFinalizeLabResults, "Tài khoản hiện tại không có quyền chốt kết quả.");
  const { lab, staffProfile, appointment } = ctx;
  transitionLabStatus(lab, LAB_ACTION.FINALIZE, staffProfile, {
    note: req.body?.note,
    summary: req.body?.summary,
  });
  await saveLabAndRespond(res, lab, 200, async (decoratedLab) => {
    await createLabResultReadyNotification({
      tenantId: req.user.tenantId,
      patient: appointment.patientId,
      lab: decoratedLab,
      appointment,
      schedule: appointment.scheduleId,
    });
  });
});

const verifyLabResult = asyncHandler(async (req, res) => {
  const rawCtx = await mustLabOfCurrentStaff(req, req.params.id);
  const ctx = assertCapability(rawCtx, rawCtx.canVerifyLabResults, "Tài khoản hiện tại không có quyền phát hành kết quả.");
  const { lab, staffProfile, appointment } = ctx;
  transitionLabStatus(lab, LAB_ACTION.VERIFY, staffProfile, { note: req.body?.note });
  await saveLabAndRespond(res, lab, 200, async (decoratedLab) => {
    await createLabResultReadyNotification({
      tenantId: req.user.tenantId,
      patient: appointment.patientId,
      lab: decoratedLab,
      appointment,
      schedule: appointment.scheduleId,
    });
  });
});

const cancelLabResult = asyncHandler(async (req, res) => {
  const rawCtx = await mustLabOfCurrentStaff(req, req.params.id);
  const ctx = assertCapability(rawCtx, rawCtx.canManageLabs, "Tài khoản hiện tại không có quyền hủy phiếu xét nghiệm.");
  const { lab, staffProfile } = ctx;
  const currentStatus = normalizeLabStatus(lab.status, lab);

  if ([LAB_STATUS.FINAL, LAB_STATUS.VERIFIED, LAB_STATUS.CANCELLED].includes(currentStatus)) {
    throw new HttpError(409, "Only labs before FINAL can be cancelled");
  }

  transitionLabStatus(lab, LAB_ACTION.CANCEL, staffProfile, { note: req.body?.note });
  await saveLabAndRespond(res, lab);
});

const createPrescription = asyncHandler(async (req, res) => {
  const payload = normalizePrescriptionPayload(req.body || {});
  const appointmentCtx = await mustAppointmentOfCurrentStaff(req, payload.appointmentId);
  const ctx = assertCapability(
    appointmentCtx,
    appointmentCtx.canPrescribe,
    "Chỉ bác sĩ mới được kê đơn thuốc."
  );
  assertAppointmentOperational(ctx.appointment, "Cannot create prescription for cancelled or no-show appointment.");

  if (String(ctx.appointment.patientId._id) !== String(payload.patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, ctx.appointment, ctx.staffProfile);

  const item = new Prescription({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    patientId: payload.patientId,
    prescribedByStaffId: ctx.staffProfile._id,
    clinicalStatus: payload.clinicalStatus,
    pharmacyFulfillmentStatus: PHARMACY_FULFILLMENT_STATUS.PENDING_PHARMACY,
    medications: payload.medications,
    sentToPharmacyAt:
      payload.clinicalStatus === CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY ? new Date() : null,
    sentToPharmacyByStaffId:
      payload.clinicalStatus === CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY ? ctx.staffProfile._id : null,
    createdAt: new Date(),
  });

  await savePrescriptionAndRespond(req, res, item, 201, {
    appointmentId: ctx.appointment._id,
  });
});

const updatePrescription = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canPrescribe,
    "Chỉ bác sĩ mới được sửa đơn thuốc."
  );

  const payload = normalizePrescriptionPayload(req.body || {});
  const { item, encounter } = await mustPrescriptionOfCurrentStaff(req, req.params.id);

  if (!isClinicalEditableByDoctor(item)) {
    throw new HttpError(409, "Prescription already entered dispensing workflow and can no longer be edited.");
  }

  item.medications = payload.medications;
  item.clinicalStatus = payload.clinicalStatus;
  if (payload.clinicalStatus === CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY && !item.sentToPharmacyAt) {
    item.sentToPharmacyAt = new Date();
    item.sentToPharmacyByStaffId = ctx.staffProfile._id;
  }

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId || payload.appointmentId,
  });
});

const sendPrescriptionToPharmacy = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canPrescribe,
    "Chi bac sy moi duoc gui don sang nha thuoc."
  );

  const { item, encounter } = await mustPrescriptionOfCurrentStaff(req, req.params.id);
  if (!isClinicalEditableByDoctor(item)) {
    throw new HttpError(409, "Prescription can no longer be sent because pharmacy has already started.");
  }
  if (!Array.isArray(item.medications) || item.medications.length === 0) {
    throw new HttpError(400, "Prescription must contain at least one medication before sending to pharmacy.");
  }

  item.clinicalStatus = CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY;
  item.pharmacyFulfillmentStatus = PHARMACY_FULFILLMENT_STATUS.PENDING_PHARMACY;
  item.sentToPharmacyAt = new Date();
  item.sentToPharmacyByStaffId = ctx.staffProfile._id;

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId,
  });
});

const cancelPrescriptionByDoctor = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canPrescribe,
    "Chi bac sy moi duoc huy don thuoc."
  );

  const { item, encounter } = await mustPrescriptionOfCurrentStaff(req, req.params.id);
  if (!isClinicalEditableByDoctor(item)) {
    throw new HttpError(409, "Prescription can no longer be cancelled because pharmacy has already started.");
  }

  item.clinicalStatus = CLINICAL_PRESCRIPTION_STATUS.CANCELLED_BY_DOCTOR;

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId,
  });
});

const approvePrescription = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canApprovePrescriptions,
    "Tài khoản hiện tại không có quyền duyệt đơn thuốc."
  );

  const payload = normalizeReviewPayload(req.body || {});
  const { item } = await mustPrescriptionOfCurrentStaff(req, req.params.id);
  const currentStatus = getClinicalPrescriptionStatus(item);
  const currentPharmacyStatus = getPharmacyFulfillmentStatus(item);

  if (currentStatus !== CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY) {
    throw new HttpError(409, "Only prescriptions sent to pharmacy can be reviewed.");
  }
  if (isPharmacyFinalStatus(currentPharmacyStatus)) {
    throw new HttpError(409, "Prescription has already completed the pharmacy workflow.");
  }
  if (!Array.isArray(item.medications) || item.medications.length === 0) {
    throw new HttpError(400, "Prescription must contain at least one medication before approval.");
  }

  const now = new Date();
  for (let index = 0; index < item.medications.length; index += 1) {
    const currentMedication = item.medications[index];
    const inventory = await findDrugInventoryForMedication(req.user.tenantId, currentMedication);

    if (!inventory) {
      throw new HttpError(
        409,
        `Medication ${currentMedication.drugName || currentMedication.drugCode || `#${index + 1}`} is not available in drug inventory.`
      );
    }

    const quotedQty = Number(currentMedication.quantity || 0);
    currentMedication.inventoryDrugId = inventory._id;
    currentMedication.drugCode = inventory.drugCode || currentMedication.drugCode || "";
    currentMedication.drugName = inventory.drugName || currentMedication.drugName || "";
    currentMedication.category = inventory.category || currentMedication.category || "";
    currentMedication.ingredient = inventory.ingredient || currentMedication.ingredient || "";
    currentMedication.usageInstructions = inventory.usageInstructions || currentMedication.usageInstructions || "";
    currentMedication.quotedQty = quotedQty;
    currentMedication.quotedUnitPrice = Number(inventory.sellingPrice || 0);
    currentMedication.quotedLineTotal = quotedQty * Number(inventory.sellingPrice || 0);
    currentMedication.quotedAt = now;
    currentMedication.quotedByStaffId = ctx.staffProfile._id;
  }

  item.pharmacyFulfillmentStatus = PHARMACY_FULFILLMENT_STATUS.READY_TO_DISPENSE;
  item.reviewNote = payload.reviewNote;
  item.counselingNote = payload.counselingNote || item.counselingNote || "";
  item.reviewedAt = now;
  item.reviewedByStaffId = ctx.staffProfile._id;
  item.pricingQuotedAt = now;
  item.pricingQuotedByStaffId = ctx.staffProfile._id;

  const { encounter } = await getPrescriptionAppointmentContext(req.user.tenantId, item);

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId || null,
  });
});

const dispensePrescription = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canDispensePrescriptions,
    "Tài khoản hiện tại không có quyền cấp phát đơn thuốc."
  );
  const payload = normalizeDispensePayload(req.body || {});
  const { item } = await mustPrescriptionOfCurrentStaff(req, req.params.id);
  const previousDispensingStatus = getPharmacyFulfillmentStatus(item);

  if (getClinicalPrescriptionStatus(item) !== CLINICAL_PRESCRIPTION_STATUS.SENT_TO_PHARMACY) {
    throw new HttpError(409, "Prescription must be sent to pharmacy before dispensing.");
  }
  if (getPharmacyFulfillmentStatus(item) === PHARMACY_FULFILLMENT_STATUS.DISPENSED) {
    throw new HttpError(409, "Prescription has already been fully dispensed.");
  }
  if (
    ![PHARMACY_FULFILLMENT_STATUS.READY_TO_DISPENSE, PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED].includes(
      getPharmacyFulfillmentStatus(item)
    )
  ) {
    throw new HttpError(409, "Prescription must be reviewed and priced before dispensing.");
  }

  const dispenseMap = new Map(
    payload.medications.map((medication, index) => [getMedicationLookupKey(medication, index), medication])
  );
  const now = new Date();
  const dispenseEvent = {
    dispensedAt: now,
    dispensedByStaffId: ctx.staffProfile._id,
    note: payload.counselingNote || payload.instructionNote || "",
    items: [],
  };

  for (let index = 0; index < item.medications.length; index += 1) {
    const currentMedication = item.medications[index];
    const payloadMedication =
      dispenseMap.get(getMedicationLookupKey(currentMedication, index)) ||
      payload.medications[index] ||
      null;

    if (!payloadMedication) continue;

    const nextDispensedQty = payloadMedication.dispensedQty ?? currentMedication.dispensedQty ?? 0;
    const previousDispensedQty = currentMedication.dispensedQty ?? 0;
    const stockDelta = nextDispensedQty - previousDispensedQty;

    if (stockDelta < 0) {
      throw new HttpError(409, "Dispensed quantity cannot be reduced because stock has already been deducted.");
    }
    if (currentMedication.quantity !== null && nextDispensedQty > currentMedication.quantity) {
      throw new HttpError(400, `Dispensed quantity exceeds prescribed quantity for ${currentMedication.drugName || currentMedication.drugCode || "medication"}.`);
    }

    currentMedication.dispensedQty = nextDispensedQty;
    currentMedication.stockDeductedQty = nextDispensedQty;
    currentMedication.dispenseNote = payloadMedication.dispenseNote || currentMedication.dispenseNote || "";

    if (stockDelta > 0) {
      const inventory = await findDrugInventoryForMedication(req.user.tenantId, currentMedication);
      if (!inventory) {
        throw new HttpError(409, `Medication ${currentMedication.drugName || currentMedication.drugCode || "medication"} is missing from drug inventory.`);
      }
      if (Number(inventory.quantity || 0) < stockDelta) {
        throw new HttpError(409, `Insufficient inventory for ${currentMedication.drugName || currentMedication.drugCode || "medication"}.`);
      }

      const stockBefore = Number(inventory.quantity || 0);
      const unitPrice =
        payloadMedication.dispensedUnitPriceSnapshot ??
        currentMedication.quotedUnitPrice ??
        Number(inventory.sellingPrice || 0);

      inventory.quantity = stockBefore - stockDelta;
      inventory.updatedByStaffId = ctx.staffProfile._id;
      await inventory.save();
      await syncLegacyMedicationStockFromInventory(req.user.tenantId, inventory, ctx.staffProfile._id, now);

      currentMedication.inventoryDrugId = inventory._id;
      currentMedication.drugCode = inventory.drugCode || currentMedication.drugCode || "";
      currentMedication.drugName = inventory.drugName || currentMedication.drugName || "";
      currentMedication.category = inventory.category || currentMedication.category || "";
      currentMedication.ingredient = inventory.ingredient || currentMedication.ingredient || "";
      currentMedication.usageInstructions = inventory.usageInstructions || currentMedication.usageInstructions || "";
      currentMedication.stockAfterDispense = inventory.quantity;
      currentMedication.dispensedUnitPriceSnapshot = unitPrice;
      currentMedication.dispensedLineTotal = nextDispensedQty * unitPrice;

      dispenseEvent.items.push({
        drugCode: currentMedication.drugCode,
        drugName: currentMedication.drugName,
        quantity: stockDelta,
        unitPrice,
        lineTotal: stockDelta * unitPrice,
        stockBefore,
        stockAfter: inventory.quantity,
      });

      if (true) continue;
      const stockFilter = currentMedication.drugCode
        ? { tenantId: req.user.tenantId, drugCode: currentMedication.drugCode }
        : { tenantId: req.user.tenantId, drugCode: "", drugName: currentMedication.drugName };

      let stock = await MedicationStock.findOne(stockFilter);
      if (!stock) {
        stock = new MedicationStock({
          ...stockFilter,
          drugName: currentMedication.drugName || currentMedication.drugCode || "Thuốc",
          unit: currentMedication.unit || "",
          quantityOnHand: 0,
        });
      }

      stock.drugName = currentMedication.drugName || stock.drugName;
      stock.unit = currentMedication.unit || stock.unit;
      stock.quantityOnHand -= stockDelta;
      stock.updatedByStaffId = ctx.staffProfile._id;
      stock.updatedAt = now;
      await stock.save();

      currentMedication.stockAfterDispense = stock.quantityOnHand;
    }
  }

  item.pharmacyFulfillmentStatus = resolvePharmacyStatusFromMedications(item.medications);
  if (item.pharmacyFulfillmentStatus !== PHARMACY_FULFILLMENT_STATUS.READY_TO_DISPENSE) {
    item.dispensedAt = now;
    item.dispensedByStaffId = ctx.staffProfile._id;
  }
  item.instructionNote = payload.instructionNote;
  item.instructionConfirmed = payload.instructionConfirmed;
  item.instructionConfirmedAt = payload.instructionConfirmed ? now : null;
  item.instructionConfirmedByStaffId = payload.instructionConfirmed ? ctx.staffProfile._id : null;
  if (payload.instructionConfirmed || payload.counselingNote) {
    item.counseledAt = now;
    item.counseledByStaffId = ctx.staffProfile._id;
    item.counselingNote = payload.counselingNote || payload.instructionNote || item.counselingNote || "";
  }
  if (dispenseEvent.items.length) {
    item.dispenseEvents.push(dispenseEvent);
  }

  const { encounter, appointment } = await getPrescriptionAppointmentContext(req.user.tenantId, item);

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId,
  }, async (savedItem) => {
    if (
      previousDispensingStatus === PHARMACY_FULFILLMENT_STATUS.DISPENSED ||
      getPharmacyFulfillmentStatus(savedItem) !== PHARMACY_FULFILLMENT_STATUS.DISPENSED
    ) {
      return;
    }

    await createPrescriptionReadyNotification({
      tenantId: req.user.tenantId,
      patient: appointment?.patientId || { _id: savedItem.patientId },
      prescription: savedItem,
      appointment,
      schedule: appointment?.scheduleId || null,
    });
  });
});

const markPrescriptionNotPurchased = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canDispensePrescriptions,
    "Tai khoan hien tai khong co quyen xu ly don thuoc."
  );
  const payload = normalizePharmacyTerminalPayload(req.body || {});
  if (!payload.reason) {
    throw new HttpError(400, "reason is required");
  }

  const { item } = await mustPrescriptionOfCurrentStaff(req, req.params.id);
  if (getPharmacyFulfillmentStatus(item) === PHARMACY_FULFILLMENT_STATUS.DISPENSED) {
    throw new HttpError(409, "Dispensed prescriptions cannot be marked as not purchased.");
  }
  if ((item.medications || []).some((medication) => Number(medication.dispensedQty || 0) > 0)) {
    throw new HttpError(409, "Prescriptions that already dispensed medication cannot be marked as not purchased.");
  }

  item.pharmacyFulfillmentStatus = PHARMACY_FULFILLMENT_STATUS.NOT_PURCHASED;
  item.notPurchasedAt = new Date();
  item.notPurchasedByStaffId = ctx.staffProfile._id;
  item.notPurchasedReason = payload.reason;
  const { encounter, appointment } = await getPrescriptionAppointmentContext(req.user.tenantId, item);

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId || null,
  }, async (savedItem) => {
    await createPrescriptionNotPurchasedNotification({
      tenantId: req.user.tenantId,
      patient: appointment?.patientId || { _id: savedItem.patientId },
      prescription: savedItem,
      appointment,
      schedule: appointment?.scheduleId || null,
      reason: payload.reason,
    });
  });
});

const voidPrescriptionByPharmacy = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canApprovePrescriptions || currentCtx.canDispensePrescriptions,
    "Tai khoan hien tai khong co quyen vo hieu don thuoc."
  );
  const payload = normalizePharmacyTerminalPayload(req.body || {});
  if (!payload.reason) {
    throw new HttpError(400, "reason is required");
  }

  const { item } = await mustPrescriptionOfCurrentStaff(req, req.params.id);
  if ((item.medications || []).some((medication) => Number(medication.dispensedQty || 0) > 0)) {
    throw new HttpError(409, "Cannot void a prescription that has already been dispensed.");
  }

  item.pharmacyFulfillmentStatus = PHARMACY_FULFILLMENT_STATUS.VOIDED_BY_PHARMACY;
  item.voidedByPharmacyAt = new Date();
  item.voidedByPharmacyStaffId = ctx.staffProfile._id;
  item.voidedByPharmacyReason = payload.reason;
  const { encounter, appointment } = await getPrescriptionAppointmentContext(req.user.tenantId, item);

  await savePrescriptionAndRespond(req, res, item, 200, {
    appointmentId: encounter?.appointmentId || null,
  }, async (savedItem) => {
    await createPrescriptionVoidedNotification({
      tenantId: req.user.tenantId,
      patient: appointment?.patientId || { _id: savedItem.patientId },
      prescription: savedItem,
      appointment,
      schedule: appointment?.scheduleId || null,
      reason: payload.reason,
    });
  });
});

const collectPayment = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canManagePayments,
    "Tài khoản hiện tại không có quyền thu tiền."
  );
  const payment = await Payment.findOne({
    _id: req.params.id,
    tenantId: req.user.tenantId,
  });

  if (!payment) {
    throw new HttpError(404, "Invoice not found");
  }

  const appointment = payment.appointmentId
    ? await Appointment.findOne({
        _id: payment.appointmentId,
        tenantId: req.user.tenantId,
      })
        .select("_id status departmentId")
        .lean()
    : null;
  const encounter = payment.appointmentId
    ? await Encounter.findOne({
        tenantId: req.user.tenantId,
        appointmentId: payment.appointmentId,
      }).lean()
    : null;

  if (!appointment || String(appointment.status || "").toUpperCase() !== "DONE") {
    throw new HttpError(409, "Thu ngân chỉ được thu tiền còn lại sau khi ca khám đã hoàn tất");
  }

  ensureSameDepartment(ctx, appointment.departmentId, "Invoice not found for current staff");

  if (Array.isArray(req.body?.adjustments)) {
    await syncCashierAdjustmentBilling({
      tenantId: req.user.tenantId,
      patientId: payment.patientId,
      appointmentId: payment.appointmentId,
      encounterId: payment.encounterId || encounter?._id || null,
      adjustments: normalizeCashierAdjustmentPayload(req.body.adjustments),
    });
  } else if (!payment.encounterId && encounter?._id) {
    payment.encounterId = encounter._id;
    await payment.save();
  }

  const refreshedPayment = await Payment.findOne({
    _id: payment._id,
    tenantId: req.user.tenantId,
  });

  if (!refreshedPayment) {
    throw new HttpError(404, "Invoice not found");
  }

  const invoiceView = serializeInvoice(refreshedPayment);
  const dueAmount = invoiceView.balanceDue;
  if (invoiceView.depositDue > 0) {
    throw new HttpError(409, "Khoan dat coc phai duoc thanh toan trong luong booking online");
  }
  if (dueAmount <= 0) {
    throw new HttpError(409, "Invoice has no outstanding amount");
  }

  const amount = dueAmount;
  const method = String(req.body?.method || "CASH").trim().toUpperCase();

  await recordPayment(refreshedPayment, {
    amount,
    stage: "FINAL",
    method,
    note: String(req.body?.note || `Collected by ${ctx.staffProfile.fullName || "cashier"}`),
  });

  const appointmentDetails = refreshedPayment.appointmentId
    ? await Appointment.findOne({
        _id: refreshedPayment.appointmentId,
        tenantId: req.user.tenantId,
      })
        .populate("patientId", PATIENT_SUMMARY_POPULATE)
        .populate("scheduleId", "date status")
        .lean()
    : null;
  const invoiceAfterPayment = serializeInvoice(refreshedPayment);

  await createPaymentCollectedNotification({
    tenantId: req.user.tenantId,
    patient: appointmentDetails?.patientId || { _id: refreshedPayment.patientId },
    invoice: invoiceAfterPayment,
    appointment: appointmentDetails,
    schedule: appointmentDetails?.scheduleId || null,
  });

  res.json({
    item: invoiceAfterPayment,
  });
});

const listDrugInventory = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  assertCapability(
    currentCtx,
    currentCtx.canManageDrugInventory || currentCtx.canAccessPrescriptions,
    "Tai khoan hien tai khong co quyen xem kho thuoc."
  );

  const query = {
    tenantId: req.user.tenantId,
    deletedAt: null,
  };

  if (!currentCtx.canManageDrugInventory) {
    query.isActive = true;
  }

  if (req.query?.activeOnly === "1") {
    query.isActive = true;
  }
  if (req.query?.category) {
    query.category = String(req.query.category).trim();
  }
  if (req.query?.keyword) {
    const keyword = String(req.query.keyword).trim();
    query.$or = [
      { drugCode: { $regex: keyword, $options: "i" } },
      { drugName: { $regex: keyword, $options: "i" } },
      { ingredient: { $regex: keyword, $options: "i" } },
      { manufacturer: { $regex: keyword, $options: "i" } },
    ];
  }

  const items = await DrugInventory.find(query)
    .sort({ category: 1, drugName: 1, createdAt: -1 })
    .lean();

  res.json({ items });
});

const createDrugInventoryItem = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canManageDrugInventory,
    "Tai khoan hien tai khong co quyen tao kho thuoc."
  );
  const payload = normalizeDrugInventoryPayload(req.body || {});

  const item = await DrugInventory.create({
    tenantId: req.user.tenantId,
    ...payload,
    createdByStaffId: ctx.staffProfile._id,
    updatedByStaffId: ctx.staffProfile._id,
  });
  await syncLegacyMedicationStockFromInventory(req.user.tenantId, item, ctx.staffProfile._id);

  res.status(201).json({ item });
});

const updateDrugInventoryItem = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canManageDrugInventory,
    "Tai khoan hien tai khong co quyen cap nhat kho thuoc."
  );
  const payload = normalizeDrugInventoryPayload(req.body || {}, { partial: true });

  const item = await DrugInventory.findOneAndUpdate(
    {
      _id: req.params.id,
      tenantId: req.user.tenantId,
      deletedAt: null,
    },
    {
      $set: {
        ...payload,
        updatedByStaffId: ctx.staffProfile._id,
      },
    },
    { new: true }
  );

  if (!item) {
    throw new HttpError(404, "Drug inventory item not found");
  }

  await syncLegacyMedicationStockFromInventory(req.user.tenantId, item, ctx.staffProfile._id);

  res.json({ item });
});

const deleteDrugInventoryItem = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  const ctx = assertCapability(
    currentCtx,
    currentCtx.canManageDrugInventory,
    "Tai khoan hien tai khong co quyen xoa kho thuoc."
  );

  const item = await DrugInventory.findOneAndUpdate(
    {
      _id: req.params.id,
      tenantId: req.user.tenantId,
      deletedAt: null,
    },
    {
      $set: {
        deletedAt: new Date(),
        isActive: false,
        updatedByStaffId: ctx.staffProfile._id,
      },
    },
    { new: true }
  );

  if (!item) {
    throw new HttpError(404, "Drug inventory item not found");
  }

  item.quantity = 0;
  await syncLegacyMedicationStockFromInventory(req.user.tenantId, item, ctx.staffProfile._id);

  res.json({ ok: true, item });
});

const getPharmacyRevenueOverview = asyncHandler(async (req, res) => {
  const currentCtx = await getCurrentStaffContext(req);
  assertCapability(
    currentCtx,
    currentCtx.canManageDrugInventory,
    "Tai khoan hien tai khong co quyen xem doanh thu nha thuoc."
  );

  const item = await getPharmacyRevenueAnalytics({
    tenantId: req.user.tenantId,
    category: req.query?.category,
    overviewRangeDays: req.query?.overviewRangeDays,
    ordersRangeDays: req.query?.ordersRangeDays,
    topRangeDays: req.query?.topRangeDays,
    topLimit: req.query?.topLimit,
    ordersPage: req.query?.ordersPage,
    ordersPageSize: req.query?.ordersPageSize,
  });

  res.json({ item });
});

module.exports = {
  getMyStaffProfile,
  changeMyPassword,
  getMySchedules,
  getMyAppointments,
  getLabWorklist,
  getPrescriptionWorklist,
  getPaymentWorklist,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  createLabOrder,
  collectLabSample,
  startLabProcessing,
  upsertLabResults,
  finalizeLabResult,
  verifyLabResult,
  cancelLabResult,
  createPrescription,
  updatePrescription,
  sendPrescriptionToPharmacy,
  cancelPrescriptionByDoctor,
  approvePrescription,
  dispensePrescription,
  markPrescriptionNotPurchased,
  voidPrescriptionByPharmacy,
  listDrugInventory,
  createDrugInventoryItem,
  updateDrugInventoryItem,
  deleteDrugInventoryItem,
  getPharmacyRevenueOverview,
  collectPayment,
};
