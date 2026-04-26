const mongoose = require("mongoose");
const { HttpError } = require("../utils/httpError");

const { Department } = require("../models/Department");
const { NewsPost } = require("../models/NewsPost");
const { StaffProfile } = require("../models/StaffProfile");
const { Schedule } = require("../models/Schedule");
const { Appointment } = require("../models/Appointment");
const { Tenant } = require("../models/Tenant");
const { PatientProfile } = require("../models/PatientProfile");
const { Payment } = require("../models/Payment");
const { generateBookingCode } = require("../utils/bookingCode");
const { recordPayment, serializeInvoice, syncAppointmentBilling } = require("../utils/billing");
const { ensurePatientCode } = require("../utils/patientCode");
const { mergeProfileFields, normalizeProfileFields } = require("../utils/patientProfilePayload");
const {
  decorateScheduleWithRuntime,
  getScheduleFutureSlots,
  isScheduleEffectiveOpen,
  isScheduleFromPreviousMonth,
} = require("../utils/scheduleRuntime");
const { createAppointmentBookedNotifications } = require("./notification.service");
const { consumeVerifiedPhoneOtp } = require("./auth.service");

function pickTenantId(req) {
  return req.query.tenantId || req.headers["x-tenant-id"] || req.user?.tenantId || process.env.DEFAULT_TENANT_ID || "";
}

function ensureTenant(req) {
  const tenantId = pickTenantId(req);
  if (!tenantId) {
    throw new HttpError(
      400,
      "tenantId missing (query tenantId, header x-tenant-id, or env DEFAULT_TENANT_ID)"
    );
  }
  return tenantId;
}

function notDeletedFilter() {
  return { isDeleted: { $ne: true } };
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizePhone(value) {
  return String(value || "").trim().replace(/\s+/g, "");
}

async function findScheduleForBooking({ tenantId, scheduleId, slot }) {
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

  if (!schedule) throw new HttpError(404, "Schedule not found");

  if (!isScheduleEffectiveOpen(schedule)) {
    throw new HttpError(409, "Selected schedule is no longer available");
  }

  const allSlots = Array.isArray(schedule.slots) ? schedule.slots : [];
  const activeSlots = getScheduleFutureSlots(schedule);
  const hasRequestedSlot = allSlots.some(
    (item) => item.startTime === slot.startTime && item.endTime === slot.endTime
  );

  const slotIndex = activeSlots.findIndex(
    (item) => item.startTime === slot.startTime && item.endTime === slot.endTime
  );

  if (!hasRequestedSlot) throw new HttpError(400, "Slot not found");
  if (slotIndex < 0) throw new HttpError(409, "Selected slot is no longer available");

  const selectedSlot = activeSlots[slotIndex];
  const remain = Number(selectedSlot.capacity || 0) - Number(selectedSlot.bookedCount || 0);
  if (remain <= 0) {
    throw new HttpError(409, "Slot is full");
  }

  return {
    schedule,
    slot: {
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
    },
  };
}

async function adjustScheduleBookingCount({
  tenantId,
  scheduleId,
  slot,
  delta,
}) {
  if (!scheduleId || !slot?.startTime || !slot?.endTime || !delta) return;

  await Schedule.updateOne(
    { _id: scheduleId, tenantId },
    { $inc: { "slots.$[elem].bookedCount": delta } },
    {
      arrayFilters: [
        {
          "elem.startTime": slot.startTime,
          "elem.endTime": slot.endTime,
          ...(delta < 0 ? { "elem.bookedCount": { $gt: 0 } } : {}),
        },
      ],
    }
  );
}

async function upsertPatientProfileForBooking({
  tenantId,
  patient,
  existingPatientId = null,
}) {
  const normalizedProfileFields = normalizeProfileFields(patient);

  if (existingPatientId) {
    const profile = await PatientProfile.findOne({
      _id: existingPatientId,
      tenantId,
      isDeleted: { $ne: true },
    });
    if (!profile) throw new HttpError(404, "Patient profile not found");
    mergeProfileFields(profile, normalizedProfileFields, false);
    if (profile.isModified()) {
      await profile.save();
    }
    return profile;
  }

  if (!patient?.fullName || !patient?.phone) {
    throw new HttpError(400, "patient.fullName & patient.phone are required");
  }

  const normalizedPhone = normalizePhone(patient.phone);
  let profile = await PatientProfile.findOne({
    tenantId,
    phone: normalizedPhone,
    ...notDeletedFilter(),
  });

  if (!profile) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      profile = new PatientProfile({
        tenantId,
        fullName: String(patient.fullName).trim(),
        phone: normalizedPhone,
        email: patient.email ? String(patient.email).trim() : "",
        ...normalizedProfileFields,
        isActive: true,
      });
      await ensurePatientCode(profile);

      try {
        await profile.save();
        return profile;
      } catch (error) {
        if (error?.code !== 11000 || !String(error.message || "").includes("patientCode")) {
          throw error;
        }
      }
    }

    throw new HttpError(500, "Unable to persist patientCode");
  }

  let changed = false;
  if (!profile.fullName && patient.fullName) {
    profile.fullName = String(patient.fullName).trim();
    changed = true;
  }
  if (!profile.email && patient.email) {
    profile.email = String(patient.email).trim();
    changed = true;
  }
  if (mergeProfileFields(profile, normalizedProfileFields, false)) {
    changed = true;
  }

  let saved = false;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await ensurePatientCode(profile);

    if (!changed && !profile.isModified("patientCode")) {
      saved = true;
      break;
    }

    try {
      await profile.save();
      saved = true;
      break;
    } catch (error) {
      if (error?.code !== 11000 || !String(error.message || "").includes("patientCode")) {
        throw error;
      }
      profile.patientCode = "";
    }
  }

  if (!saved) {
    throw new HttpError(500, "Unable to persist patientCode");
  }

  return profile;
}

async function bookAppointmentForPatient({
  tenantId,
  patientDoc,
  scheduleId,
  departmentId,
  staffId,
  slot,
  reason = "",
}) {
  const { schedule, slot: resolvedSlot } = await findScheduleForBooking({
    tenantId,
    scheduleId,
    slot,
  });

  let appointment = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const bookingCode = await generateBookingCode(tenantId);

    try {
      appointment = await Appointment.create({
        tenantId,
        patientId: patientDoc._id,
        departmentId: departmentId || schedule.departmentId,
        staffId: staffId || schedule.staffId,
        scheduleId: schedule._id,
        slot: {
          startTime: resolvedSlot.startTime,
          endTime: resolvedSlot.endTime,
        },
        reason: String(reason || "").trim(),
        status: "PENDING",
        bookingCode,
      });
      break;
    } catch (error) {
      if (error?.code !== 11000 || !String(error.message || "").includes("bookingCode")) {
        throw error;
      }
    }
  }

  if (!appointment) {
    throw new HttpError(500, "Unable to generate booking code");
  }

  await adjustScheduleBookingCount({
    tenantId,
    scheduleId: schedule._id,
    slot: resolvedSlot,
    delta: 1,
  });

  const invoice = await syncAppointmentBilling({
    tenantId,
    patientId: patientDoc._id,
    appointmentId: appointment._id,
    appointmentLabel: `${schedule.date} ${resolvedSlot.startTime}-${resolvedSlot.endTime}`,
  });

  await createAppointmentBookedNotifications({
    tenantId,
    patient: patientDoc,
    appointment,
    schedule,
  });

  return {
    appointment,
    schedule,
    invoice,
  };
}

async function getNewsList(req) {
  const tenantId = ensureTenant(req);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const q = String(req.query.q || "").trim();
  const skip = (page - 1) * limit;

  const filter = {
    tenantId,
    status: "PUBLISHED",
    ...notDeletedFilter(),
  };

  if (q) {
    const keywordRegex = new RegExp(q, "i");
    filter.$or = [{ title: keywordRegex }, { contentHtml: keywordRegex }, { tags: keywordRegex }];
  }

  const [items, total] = await Promise.all([
    NewsPost.find(filter).sort({ publishedAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    NewsPost.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems: total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

async function getNewsDetail(req) {
  const tenantId = ensureTenant(req);
  const { slug } = req.params;

  const item = await NewsPost.findOne({
    tenantId,
    slug,
    status: "PUBLISHED",
    ...notDeletedFilter(),
  }).lean();

  if (!item) throw new HttpError(404, "News not found");
  return item;
}

async function getTenantSettings(req) {
  const tenantId = ensureTenant(req);
  const item = await Tenant.findById(tenantId)
    .select("code name address phone isActive appointmentCancelCutoffHours")
    .lean();

  if (!item) throw new HttpError(404, "Tenant not found");
  return item;
}

async function getDepartmentList(req) {
  const tenantId = ensureTenant(req);

  const items = await Department.find({
    tenantId,
    isActive: true,
    ...notDeletedFilter(),
  })
    .sort({ name: 1 })
    .lean();

  return { items };
}

async function getDepartmentDetail(req) {
  const tenantId = ensureTenant(req);
  const { id } = req.params;

  if (!isValidObjectId(id)) throw new HttpError(400, "Invalid department id");

  const department = await Department.findOne({
    _id: id,
    tenantId,
    ...notDeletedFilter(),
  }).lean();

  if (!department) throw new HttpError(404, "Department not found");

  const doctors = await StaffProfile.find({
    tenantId,
    staffType: "DOCTOR",
    departmentId: department._id,
    isActive: true,
    ...notDeletedFilter(),
  })
    .sort({ fullName: 1 })
    .lean();

  return { department, doctors };
}

async function getDoctorList(req) {
  const tenantId = ensureTenant(req);
  const { departmentId = "", q = "" } = req.query;

  const filter = {
    tenantId,
    staffType: "DOCTOR",
    isActive: true,
    ...notDeletedFilter(),
  };

  if (departmentId) {
    if (!isValidObjectId(departmentId)) {
      throw new HttpError(400, "Invalid departmentId");
    }
    filter.departmentId = departmentId;
  }

  if (q) {
    filter.fullName = { $regex: String(q).trim(), $options: "i" };
  }

  const items = await StaffProfile.find(filter)
    .populate("departmentId", "name")
    .sort({ fullName: 1 })
    .lean();

  return {
    items: items.map((doc) => ({
      ...doc,
      department: doc.departmentId
        ? {
            _id: doc.departmentId._id,
            name: doc.departmentId.name,
          }
        : null,
      departmentId: doc.departmentId?._id || doc.departmentId,
    })),
  };
}

async function getDoctorDetail(req) {
  const tenantId = ensureTenant(req);
  const { id } = req.params;

  if (!isValidObjectId(id)) throw new HttpError(400, "Invalid doctor id");

  const item = await StaffProfile.findOne({
    _id: id,
    tenantId,
    staffType: "DOCTOR",
    ...notDeletedFilter(),
  })
    .populate("departmentId", "name")
    .lean();

  if (!item) throw new HttpError(404, "Doctor not found");

  return {
    ...item,
    department: item.departmentId
      ? {
          _id: item.departmentId._id,
          name: item.departmentId.name,
        }
      : null,
    departmentId: item.departmentId?._id || item.departmentId,
  };
}

async function getScheduleList(req) {
  const tenantId = ensureTenant(req);
  const { date = "", departmentId = "", staffId = "" } = req.query;

  const filter = {
    tenantId,
    status: "OPEN",
    ...notDeletedFilter(),
  };

  if (date) filter.date = date;

  if (departmentId) {
    if (!isValidObjectId(departmentId)) {
      throw new HttpError(400, "Invalid departmentId");
    }
    filter.departmentId = departmentId;
  }

  if (staffId) {
    if (!isValidObjectId(staffId)) {
      throw new HttpError(400, "Invalid staffId");
    }
    filter.staffId = staffId;
  }

  const items = await Schedule.find(filter)
    .populate("departmentId", "name")
    .populate("staffId", "fullName")
    .sort({ date: 1, createdAt: 1 })
    .lean();
  const now = new Date();

  const visibleItems = items
    .filter((item) => !isScheduleFromPreviousMonth(item, now))
    .map((item) => decorateScheduleWithRuntime(item, now, { futureSlotsOnly: true }))
    .filter((item) => item.status === "OPEN" && item.slots.length > 0);

  return {
    items: visibleItems.map((item) => ({
      ...item,
      department: item.departmentId
        ? {
            _id: item.departmentId._id,
            name: item.departmentId.name,
          }
        : null,
      staff: item.staffId
        ? {
            _id: item.staffId._id,
            fullName: item.staffId.fullName,
          }
        : null,
      departmentId: item.departmentId?._id || item.departmentId,
      staffId: item.staffId?._id || item.staffId,
    })),
  };
}

async function createPublicAppointment(req) {
  const tenantId = ensureTenant(req);
  const {
    patient,
    scheduleId,
    departmentId,
    staffId,
    slot,
    reason,
    otpVerificationId,
    paymentConfirmed,
  } = req.body || {};

  if (!patient?.fullName || !patient?.phone) {
    throw new HttpError(400, "patient.fullName & patient.phone are required");
  }

  await consumeVerifiedPhoneOtp({
    tenantId,
    verificationId: otpVerificationId,
    phone: patient.phone,
    purpose: "PUBLIC_BOOKING",
  });

  const patientDoc = await upsertPatientProfileForBooking({
    tenantId,
    patient,
  });

  const { appointment, schedule, invoice } = await bookAppointmentForPatient({
    tenantId,
    patientDoc,
    scheduleId,
    departmentId,
    staffId,
    slot,
    reason,
  });

  if (paymentConfirmed) {
    const invoiceView = serializeInvoice(invoice);
    const amount = invoiceView.depositDue > 0 ? invoiceView.depositDue : invoiceView.balanceDue;

    if (amount > 0) {
      await recordPayment(invoice, {
        amount,
        stage: invoiceView.depositDue > 0 ? "DEPOSIT" : "FINAL",
        method: "MOCK_QR",
        note: "Public portal mock payment",
      });
    }
  }

  return {
    bookingCode: appointment.bookingCode,
    paymentCompleted: Boolean(paymentConfirmed),
    item: {
      _id: appointment._id,
      bookingCode: appointment.bookingCode,
      status: appointment.status,
      slot: appointment.slot,
      date: schedule.date,
      billing: serializeInvoice(invoice),
    },
  };
}

async function getAppointmentDetail(req) {
  const tenantId = ensureTenant(req);
  const { bookingCode } = req.params;

  let item = await Appointment.findOne({ tenantId, bookingCode }).lean();

  if (!item && isValidObjectId(bookingCode)) {
    item = await Appointment.findOne({ tenantId, _id: bookingCode }).lean();
  }

  if (!item) throw new HttpError(404, "Appointment not found");

  const schedule = item.scheduleId ? await Schedule.findById(item.scheduleId).select("date").lean() : null;
  const invoice = await Payment.findOne({ tenantId, appointmentId: item._id }).lean();

  return {
    ...item,
    date: schedule?.date || "",
    billing: invoice ? serializeInvoice(invoice) : null,
  };
}

module.exports = {
  adjustScheduleBookingCount,
  bookAppointmentForPatient,
  ensureTenant,
  findScheduleForBooking,
  getAppointmentDetail,
  getDepartmentDetail,
  getDepartmentList,
  getDoctorDetail,
  getDoctorList,
  getNewsDetail,
  getNewsList,
  getTenantSettings,
  getScheduleList,
  createPublicAppointment,
  normalizePhone,
  upsertPatientProfileForBooking,
};
