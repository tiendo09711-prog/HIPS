const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { User } = require("../models/User");
const { Tenant } = require("../models/Tenant");
const { PatientProfile } = require("../models/PatientProfile");
const { Appointment } = require("../models/Appointment");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { Payment } = require("../models/Payment");
const { Schedule } = require("../models/Schedule");
const { makeBookingCode } = require("../utils/bookingCode");
const { normalizePhone, isValidPhone } = require("../utils/phone");
const { makeSyntheticPatientEmail } = require("../services/auth.service");
const {
  ensurePatientCodeForProfile,
  listPatientProfilesByPhone,
} = require("../services/patientProfile.service");

const DEFAULT_APPOINTMENT_CANCEL_CUTOFF_HOURS = 24;
const MANAGEABLE_APPOINTMENT_STATUSES = new Set(["PENDING", "CONFIRMED"]);

function isValidObjectId(id) {
  return /^[a-f\d]{24}$/i.test(String(id || ""));
}

function notDeletedFilter() {
  return { isDeleted: { $ne: true } };
}

function normalizeAppointmentCutoffHours(value) {
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours < 0) {
    return DEFAULT_APPOINTMENT_CANCEL_CUTOFF_HOURS;
  }
  return Math.round(hours);
}

function parseDateOnly(value) {
  const [year, month, day] = String(value || "").split("-").map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildDateTime(dateInput, timeInput) {
  const baseDate = parseDateOnly(dateInput);
  const [hours, minutes] = String(timeInput || "").split(":").map(Number);
  if (!baseDate || !Number.isInteger(hours) || !Number.isInteger(minutes)) return null;

  const value = new Date(baseDate);
  value.setHours(hours, minutes, 0, 0);
  return Number.isNaN(value.getTime()) ? null : value;
}

function toIsoOrNull(value) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return null;
  return value.toISOString();
}

function sameSlot(left, right) {
  return (
    String(left?.startTime || "") === String(right?.startTime || "") &&
    String(left?.endTime || "") === String(right?.endTime || "")
  );
}

function getAppointmentDate(item) {
  return item?.scheduleId?.date || item?.date || "";
}

function buildAppointmentManagement(item, policy, now = new Date()) {
  const status = String(item?.status || "").toUpperCase();
  const startsAt = buildDateTime(getAppointmentDate(item), item?.slot?.startTime);
  const cancelCutoffAt = startsAt
    ? new Date(startsAt.getTime() - policy.cancelCutoffHours * 60 * 60 * 1000)
    : null;
  const isFuture = Boolean(startsAt && startsAt.getTime() > now.getTime());
  const beforeCutoff = Boolean(cancelCutoffAt && now.getTime() < cancelCutoffAt.getTime());
  const canManage = MANAGEABLE_APPOINTMENT_STATUSES.has(status) && isFuture;

  return {
    canCancel: canManage && beforeCutoff,
    canReschedule: canManage && beforeCutoff,
    canConfirmNoShow: canManage && !beforeCutoff,
    startsAt: toIsoOrNull(startsAt),
    cancelCutoffAt: toIsoOrNull(cancelCutoffAt),
    cancelCutoffHours: policy.cancelCutoffHours,
  };
}

function mapPatientAppointment(item, policy, now = new Date()) {
  const management = buildAppointmentManagement(item, policy, now);

  return {
    ...item,
    department: item.departmentId || null,
    staff: item.staffId || null,
    schedule: item.scheduleId || null,
    departmentId: item.departmentId?._id || item.departmentId || null,
    staffId: item.staffId?._id || item.staffId || null,
    scheduleId: item.scheduleId?._id || item.scheduleId || null,
    date: item.scheduleId?.date || item.date || "",
    management,
  };
}

async function getAppointmentPolicy(tenantId) {
  const tenant = await Tenant.findById(tenantId).select("appointmentCancelCutoffHours").lean();

  return {
    cancelCutoffHours: normalizeAppointmentCutoffHours(tenant?.appointmentCancelCutoffHours),
  };
}

async function getPatientProfileByUser(req) {
  const tenantId = req.user?.tenantId;
  const userId = req.user?.id;

  if (!tenantId || !userId) {
    throw new HttpError(401, "Unauthorized");
  }

  const profile = await PatientProfile.findOne({
    tenantId,
    userId,
    isDeleted: { $ne: true },
  });

  if (!profile) {
    throw new HttpError(404, "Patient profile not found");
  }

  if (!profile.patientCode) {
    await ensurePatientCodeForProfile(profile);
  }

  return profile;
}

async function mustMyAppointment(req, profile, appointmentId) {
  if (!isValidObjectId(appointmentId)) {
    throw new HttpError(400, "appointmentId invalid");
  }

  const appointment = await Appointment.findOne({
    _id: appointmentId,
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date status slots")
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .lean();

  if (!appointment) {
    throw new HttpError(404, "Appointment not found");
  }

  return appointment;
}

function assertCanCancelOrReschedule(appointment, policy) {
  const management = buildAppointmentManagement(appointment, policy);
  if (!management.canCancel) {
    throw new HttpError(
      409,
      `Appointment can only be cancelled or rescheduled before ${policy.cancelCutoffHours} hour(s) of the visit`
    );
  }

  return management;
}

function assertCanConfirmNoShow(appointment, policy) {
  const management = buildAppointmentManagement(appointment, policy);
  if (!management.canConfirmNoShow) {
    throw new HttpError(409, "Appointment cannot be marked as no-show in the current state");
  }

  return management;
}

async function releaseScheduleSlot(tenantId, scheduleId, slot) {
  if (!isValidObjectId(scheduleId) || !slot?.startTime || !slot?.endTime) return;

  await Schedule.updateOne(
    { _id: scheduleId, tenantId },
    { $inc: { "slots.$[elem].bookedCount": -1 } },
    {
      arrayFilters: [
        {
          "elem.startTime": slot.startTime,
          "elem.endTime": slot.endTime,
          "elem.bookedCount": { $gt: 0 },
        },
      ],
    }
  );
}

async function reserveScheduleSlot(tenantId, scheduleId, slot) {
  if (!scheduleId || !isValidObjectId(scheduleId)) {
    throw new HttpError(400, "scheduleId invalid");
  }

  if (!slot?.startTime || !slot?.endTime) {
    throw new HttpError(400, "slot.startTime & slot.endTime are required");
  }

  const schedule = await Schedule.findOne({
    _id: scheduleId,
    tenantId,
    status: "OPEN",
    ...notDeletedFilter(),
  });

  if (!schedule) {
    throw new HttpError(404, "Schedule not found");
  }

  const selectedSlot = (schedule.slots || []).find(
    (item) => item.startTime === slot.startTime && item.endTime === slot.endTime
  );

  if (!selectedSlot) {
    throw new HttpError(400, "Slot not found");
  }

  const remain = (selectedSlot.capacity || 0) - (selectedSlot.bookedCount || 0);
  if (remain <= 0) {
    throw new HttpError(409, "Slot is full");
  }

  await Schedule.updateOne(
    { _id: schedule._id, tenantId, status: "OPEN" },
    { $inc: { "slots.$[elem].bookedCount": 1 } },
    {
      arrayFilters: [
        {
          "elem.startTime": slot.startTime,
          "elem.endTime": slot.endTime,
        },
      ],
    }
  );

  return schedule;
}

async function ensureNoDuplicateAppointment({
  tenantId,
  patientId,
  scheduleId,
  slot,
  excludeAppointmentId = null,
}) {
  const existingAppointment = await Appointment.findOne({
    tenantId,
    patientId,
    scheduleId,
    "slot.startTime": slot.startTime,
    "slot.endTime": slot.endTime,
    ...(excludeAppointmentId ? { _id: { $ne: excludeAppointmentId } } : {}),
    status: { $nin: ["CANCELLED"] },
  }).lean();

  if (existingAppointment) {
    throw new HttpError(409, "You already booked this slot");
  }
}

const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  res.json({ item: profile.toObject() });
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const policy = await getAppointmentPolicy(req.user.tenantId);

  const items = await Appointment.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({
    items: items.map((item) => mapPatientAppointment(item, policy)),
    policy,
  });
});

const getMyMedicalRecords = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await MedicalRecord.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  res.json({ items });
});

const getMyLabResults = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await LabResult.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("orderedByStaffId", "fullName specialties")
    .sort({ resultAt: -1, _id: -1 })
    .lean();

  res.json({ items });
});

const getMyPrescriptions = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await Prescription.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("prescribedByStaffId", "fullName specialties")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items });
});

const getMyPayments = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await Payment.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .sort({ paidAt: -1, _id: -1 })
    .lean();

  res.json({ items });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const payload = req.body || {};
  const nextFullName = String(payload.fullName || "").trim();
  const nextPhone = normalizePhone(payload.phone);

  if (!nextFullName) {
    throw new HttpError(400, "fullName is required");
  }

  if (!isValidPhone(nextPhone)) {
    throw new HttpError(400, "phone is invalid");
  }

  const conflictProfiles = await listPatientProfilesByPhone({
    tenantId: req.user.tenantId,
    phone: nextPhone,
  });
  const hasConflictProfile = conflictProfiles.some(
    (item) => String(item._id) !== String(profile._id)
  );

  if (hasConflictProfile) {
    throw new HttpError(409, "Phone number is already used");
  }

  const user = await User.findById(req.user.id);
  if (user && user.role === "PATIENT") {
    const syntheticEmail = makeSyntheticPatientEmail(nextPhone);
    const conflictUser = await User.findOne({
      _id: { $ne: user._id },
      $or: [{ username: nextPhone }, { email: syntheticEmail }],
    }).lean();

    if (conflictUser) {
      throw new HttpError(409, "Phone number is already linked to another account");
    }
  }

  profile.fullName = nextFullName;
  profile.gender = String(payload.gender || "").trim();
  profile.dob = payload.dob || null;
  profile.phone = nextPhone;
  profile.email = String(payload.email || "").trim();
  profile.address = String(payload.address || "").trim();
  profile.identityNo = String(payload.identityNo || "").trim();
  profile.emergencyContact = {
    name: String(payload.emergencyContact?.name || "").trim(),
    phone: String(payload.emergencyContact?.phone || "").trim(),
    relation: String(payload.emergencyContact?.relation || "").trim(),
  };
  if (!profile.patientCode) {
    await ensurePatientCodeForProfile(profile);
  }
  await profile.save();

  if (user && user.role === "PATIENT") {
    const syntheticEmail = makeSyntheticPatientEmail(nextPhone);
    user.username = nextPhone;
    if (!user.email || /@patient\.hips\.local$/i.test(user.email)) {
      user.email = syntheticEmail;
    }
    await user.save();
  }

  res.json({ item: profile.toObject() });
});

const createMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { scheduleId, departmentId, staffId, slot, reason } = req.body || {};

  const schedule = await reserveScheduleSlot(req.user.tenantId, scheduleId, slot);

  let bookingCode = makeBookingCode("BK");
  for (let i = 0; i < 3; i += 1) {
    const exists = await Appointment.findOne({ tenantId: req.user.tenantId, bookingCode }).lean();
    if (!exists) break;
    bookingCode = makeBookingCode("BK");
  }

  let appointment;
  try {
    await ensureNoDuplicateAppointment({
      tenantId: req.user.tenantId,
      patientId: profile._id,
      scheduleId: schedule._id,
      slot,
    });

    appointment = await Appointment.create({
      tenantId: req.user.tenantId,
      patientId: profile._id,
      departmentId: departmentId || schedule.departmentId,
      staffId: staffId || schedule.staffId,
      scheduleId: schedule._id,
      slot: {
        startTime: slot.startTime,
        endTime: slot.endTime,
      },
      reason: reason ? String(reason).trim() : "",
      status: "CONFIRMED",
      bookingCode,
    });
  } catch (error) {
    await releaseScheduleSlot(req.user.tenantId, schedule._id, slot);
    throw error;
  }

  const payment = await Payment.create({
    tenantId: req.user.tenantId,
    patientId: profile._id,
    amount: 100000,
    currency: "VND",
    method: "QR_MOCK",
    status: "PAID",
    paidAt: new Date(),
    providerRef: `${bookingCode}-DEPOSIT`,
  });

  res.status(201).json({
    item: {
      _id: appointment._id,
      bookingCode: appointment.bookingCode,
      status: appointment.status,
      slot: appointment.slot,
      date: schedule.date,
      reason: appointment.reason,
      departmentId: appointment.departmentId,
      staffId: appointment.staffId,
    },
    payment: {
      _id: payment._id,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      paidAt: payment.paidAt,
      providerRef: payment.providerRef,
    },
  });
});

const cancelMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const policy = await getAppointmentPolicy(req.user.tenantId);
  const appointment = await mustMyAppointment(req, profile, req.params.id);

  assertCanCancelOrReschedule(appointment, policy);

  const cancelReason = String(req.body?.reason || "").trim();
  const updated = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      tenantId: req.user.tenantId,
      patientId: profile._id,
      status: { $in: [...MANAGEABLE_APPOINTMENT_STATUSES] },
    },
    {
      $set: {
        status: "CANCELLED",
        cancelReason,
        cancelledAt: new Date(),
        cancelledByRole: "PATIENT",
      },
    },
    { new: true }
  )
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date")
    .lean();

  if (!updated) {
    throw new HttpError(409, "Appointment is no longer cancellable");
  }

  await releaseScheduleSlot(req.user.tenantId, appointment.scheduleId?._id || appointment.scheduleId, appointment.slot);

  res.json({
    item: mapPatientAppointment(updated, policy),
  });
});

const rescheduleMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const policy = await getAppointmentPolicy(req.user.tenantId);
  const appointment = await mustMyAppointment(req, profile, req.params.id);
  const { scheduleId, departmentId, staffId, slot, reason } = req.body || {};

  assertCanCancelOrReschedule(appointment, policy);

  if (
    String(appointment.scheduleId?._id || appointment.scheduleId || "") === String(scheduleId || "") &&
    sameSlot(appointment.slot, slot)
  ) {
    throw new HttpError(400, "Please choose a different schedule or slot");
  }

  await ensureNoDuplicateAppointment({
    tenantId: req.user.tenantId,
    patientId: profile._id,
    scheduleId,
    slot,
    excludeAppointmentId: appointment._id,
  });

  const nextSchedule = await reserveScheduleSlot(req.user.tenantId, scheduleId, slot);

  let updated;
  try {
    updated = await Appointment.findOneAndUpdate(
      {
        _id: appointment._id,
        tenantId: req.user.tenantId,
        patientId: profile._id,
        status: { $in: [...MANAGEABLE_APPOINTMENT_STATUSES] },
      },
      {
        $set: {
          departmentId: departmentId || nextSchedule.departmentId,
          staffId: staffId || nextSchedule.staffId,
          scheduleId: nextSchedule._id,
          slot: {
            startTime: slot.startTime,
            endTime: slot.endTime,
          },
          reason: typeof reason === "string" ? reason.trim() : appointment.reason || "",
          status: "CONFIRMED",
          rescheduledAt: new Date(),
          cancelReason: "",
          cancelledAt: null,
          cancelledByRole: "",
          noShowReportedAt: null,
          noShowReportedByRole: "",
        },
        $inc: { rescheduleCount: 1 },
      },
      { new: true }
    )
      .populate("departmentId", "name location phone")
      .populate("staffId", "fullName specialties phone")
      .populate("scheduleId", "date")
      .lean();
  } catch (error) {
    await releaseScheduleSlot(req.user.tenantId, nextSchedule._id, slot);
    throw error;
  }

  if (!updated) {
    await releaseScheduleSlot(req.user.tenantId, nextSchedule._id, slot);
    throw new HttpError(409, "Appointment is no longer reschedulable");
  }

  await releaseScheduleSlot(req.user.tenantId, appointment.scheduleId?._id || appointment.scheduleId, appointment.slot);

  res.json({
    item: mapPatientAppointment(updated, policy),
  });
});

const confirmMyAppointmentNoShow = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const policy = await getAppointmentPolicy(req.user.tenantId);
  const appointment = await mustMyAppointment(req, profile, req.params.id);

  assertCanConfirmNoShow(appointment, policy);

  const updated = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      tenantId: req.user.tenantId,
      patientId: profile._id,
      status: { $in: [...MANAGEABLE_APPOINTMENT_STATUSES] },
    },
    {
      $set: {
        status: "NO_SHOW",
        noShowReportedAt: new Date(),
        noShowReportedByRole: "PATIENT",
      },
    },
    { new: true }
  )
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date")
    .lean();

  if (!updated) {
    throw new HttpError(409, "Appointment is no longer available for no-show confirmation");
  }

  res.json({
    item: mapPatientAppointment(updated, policy),
  });
});

const payMyPayment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { paymentId } = req.params;

  if (!isValidObjectId(paymentId)) {
    throw new HttpError(400, "paymentId invalid");
  }

  const payment = await Payment.findOne({
    _id: paymentId,
    tenantId: req.user.tenantId,
    patientId: profile._id,
  });

  if (!payment) {
    throw new HttpError(404, "Payment not found");
  }

  if (payment.status !== "PAID") {
    payment.status = "PAID";
    payment.paidAt = new Date();
    if (!payment.providerRef) {
      payment.providerRef = `PAY-${payment._id.toString().slice(-8).toUpperCase()}`;
    }
    await payment.save();
  }

  res.json({ item: payment.toObject() });
});

module.exports = {
  getMyProfile,
  getMyAppointments,
  getMyMedicalRecords,
  getMyLabResults,
  getMyPrescriptions,
  getMyPayments,
  updateMyProfile,
  createMyAppointment,
  cancelMyAppointment,
  rescheduleMyAppointment,
  confirmMyAppointmentNoShow,
  payMyPayment,
};
