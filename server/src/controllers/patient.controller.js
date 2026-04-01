const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { PatientProfile } = require("../models/PatientProfile");
const { Appointment } = require("../models/Appointment");
const { Schedule } = require("../models/Schedule");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { Payment } = require("../models/Payment");
const { Notification } = require("../models/Notification");
const { canPatientViewLab, decorateLabResult, getLabSortDate } = require("../utils/labWorkflow");
const {
  cancelAppointmentInvoice,
  recordPayment,
  serializeInvoice,
  syncAppointmentBilling,
} = require("../utils/billing");
const {
  adjustScheduleBookingCount,
  bookAppointmentForPatient,
  findScheduleForBooking,
} = require("../services/public.service");
const {
  createAppointmentCancelledNotification,
  createAppointmentScheduleChangedNotifications,
  processDueNotifications,
} = require("../services/notification.service");
const PRESCRIPTION_POPULATE_OPTIONS = [
  { path: "prescribedByStaffId", select: "fullName specialties" },
  { path: "reviewedByStaffId", select: "fullName specialties" },
  { path: "dispensedByStaffId", select: "fullName specialties" },
  { path: "instructionConfirmedByStaffId", select: "fullName specialties" },
];

function trimText(value) {
  return String(value || "").trim();
}

function normalizeOptionalDate(value, fieldName) {
  if (value === undefined || value === null || value === "") return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `${fieldName} is invalid`);
  }

  return date;
}

function normalizeProfileUpdate(body = {}) {
  const fullName = trimText(body.fullName);
  const phone = trimText(body.phone);

  if (!fullName) {
    throw new HttpError(400, "fullName is required");
  }

  if (!phone) {
    throw new HttpError(400, "phone is required");
  }

  return {
    fullName,
    gender: trimText(body.gender).toUpperCase(),
    dob: normalizeOptionalDate(body.dob, "dob"),
    phone,
    email: trimText(body.email),
    address: trimText(body.address),
    identityNo: trimText(body.identityNo),
    identityDocument: trimText(body.identityDocument),
    healthInsurance: {
      insuranceObject: trimText(body.healthInsurance?.insuranceObject),
      cardNumber: trimText(body.healthInsurance?.cardNumber),
      initialRegistrationPlace: trimText(body.healthInsurance?.initialRegistrationPlace),
      benefitLevel: trimText(body.healthInsurance?.benefitLevel),
      referralPaper: trimText(body.healthInsurance?.referralPaper),
    },
    emergencyContact: {
      name: trimText(body.emergencyContact?.name),
      phone: trimText(body.emergencyContact?.phone),
      relation: trimText(body.emergencyContact?.relation),
    },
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
  }).lean();

  if (!profile) {
    throw new HttpError(404, "Patient profile not found");
  }

  return profile;
}

async function buildAppointmentWaitStatus(tenantId, appointment) {
  const scheduleId = appointment?.scheduleId?._id || appointment?.scheduleId || null;
  if (!scheduleId) {
    return {
      appointmentId: appointment?._id || null,
      queueNumber: null,
      patientsAhead: 0,
      checkedInAhead: 0,
      totalActive: 0,
      stage: "UNSCHEDULED",
    };
  }

  const peers = await Appointment.find({
    tenantId,
    scheduleId,
    status: { $in: ["PENDING", "CONFIRMED", "CHECKED_IN", "DONE"] },
  })
    .select("_id status slot createdAt")
    .sort({ "slot.startTime": 1, createdAt: 1, _id: 1 })
    .lean();

  const currentIndex = peers.findIndex((item) => String(item._id) === String(appointment._id));
  if (currentIndex < 0) {
    return {
      appointmentId: appointment._id,
      queueNumber: null,
      patientsAhead: 0,
      checkedInAhead: 0,
      totalActive: peers.length,
      stage: "UNKNOWN",
    };
  }

  const ahead = peers.slice(0, currentIndex);
  const patientsAhead = ahead.filter((item) => item.status !== "DONE").length;
  const checkedInAhead = ahead.filter((item) => item.status === "CHECKED_IN").length;
  const activePeers = peers.filter((item) => item.status !== "DONE");
  const normalizedStatus = String(appointment.status || "").toUpperCase();

  let stage = "UPCOMING";
  if (normalizedStatus === "CHECKED_IN") {
    stage = checkedInAhead === 0 ? "NEXT" : "IN_QUEUE";
  } else if (normalizedStatus === "DONE") {
    stage = "COMPLETED";
  } else if (normalizedStatus === "CANCELLED") {
    stage = "CANCELLED";
  }

  return {
    appointmentId: appointment._id,
    queueNumber: currentIndex + 1,
    patientsAhead,
    checkedInAhead,
    totalActive: activePeers.length,
    stage,
  };
}

const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  res.json({ item: profile });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const tenantId = req.user?.tenantId;
  const userId = req.user?.id;

  if (!tenantId || !userId) {
    throw new HttpError(401, "Unauthorized");
  }

  const payload = normalizeProfileUpdate(req.body || {});
  const profile = await PatientProfile.findOne({
    tenantId,
    userId,
    isDeleted: { $ne: true },
  });

  if (!profile) {
    throw new HttpError(404, "Patient profile not found");
  }

  Object.assign(profile, payload);
  await profile.save();

  res.json({ item: profile.toObject() });
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await Appointment.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date status")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items });
});

const createMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { scheduleId, departmentId, staffId, slot, reason } = req.body || {};

  const { appointment, schedule, invoice } = await bookAppointmentForPatient({
    tenantId: req.user.tenantId,
    patientDoc: profile,
    scheduleId,
    departmentId,
    staffId,
    slot,
    reason,
  });

  res.status(201).json({
    bookingCode: appointment.bookingCode,
    item: {
      ...appointment.toObject(),
      date: schedule.date,
      billing: serializeInvoice(invoice),
    },
  });
});

const rescheduleMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { id } = req.params;
  const { scheduleId, departmentId, staffId, slot, reason } = req.body || {};

  const appointment = await Appointment.findOne({
    _id: id,
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("patientId", "fullName phone email")
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date status")
    .lean();

  if (!appointment) {
    throw new HttpError(404, "Appointment not found");
  }

  if (!["PENDING", "CONFIRMED"].includes(String(appointment.status || "").toUpperCase())) {
    throw new HttpError(409, "Only pending or confirmed appointments can be rescheduled");
  }

  const currentScheduleId = String(appointment.scheduleId?._id || appointment.scheduleId || "");
  const currentSlotKey = `${appointment.slot?.startTime || ""}-${appointment.slot?.endTime || ""}`;
  const nextSlotKey = `${slot?.startTime || ""}-${slot?.endTime || ""}`;
  if (String(scheduleId || "") === currentScheduleId && currentSlotKey === nextSlotKey) {
    throw new HttpError(409, "Appointment is already booked for this slot");
  }

  const { schedule: nextSchedule, slot: nextSlot } = await findScheduleForBooking({
    tenantId: req.user.tenantId,
    scheduleId,
    slot,
  });

  await adjustScheduleBookingCount({
    tenantId: req.user.tenantId,
    scheduleId: appointment.scheduleId?._id || appointment.scheduleId,
    slot: appointment.slot,
    delta: -1,
  });

  await adjustScheduleBookingCount({
    tenantId: req.user.tenantId,
    scheduleId: nextSchedule._id,
    slot: nextSlot,
    delta: 1,
  });

  const updated = await Appointment.findOneAndUpdate(
    {
      _id: id,
      tenantId: req.user.tenantId,
      patientId: profile._id,
    },
    {
      $set: {
        departmentId: departmentId || nextSchedule.departmentId,
        staffId: staffId || nextSchedule.staffId,
        scheduleId: nextSchedule._id,
        slot: nextSlot,
        reason: reason !== undefined ? String(reason || "").trim() : appointment.reason || "",
        status: "PENDING",
      },
    },
    { new: true }
  )
    .populate("patientId", "fullName phone email")
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date status")
    .lean();

  await syncAppointmentBilling({
    tenantId: req.user.tenantId,
    patientId: profile._id,
    appointmentId: updated._id,
    appointmentLabel: `${nextSchedule.date} ${nextSlot.startTime}-${nextSlot.endTime}`,
  });

  await createAppointmentScheduleChangedNotifications({
    tenantId: req.user.tenantId,
    appointments: [updated],
    beforeSchedule: appointment.scheduleId || null,
    afterSchedule: nextSchedule,
  });

  res.json({ item: updated });
});

const cancelMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { id } = req.params;

  const appointment = await Appointment.findOne({
    _id: id,
    tenantId: req.user.tenantId,
    patientId: profile._id,
  });

  if (!appointment) {
    throw new HttpError(404, "Appointment not found");
  }

  if (!["PENDING", "CONFIRMED"].includes(String(appointment.status || "").toUpperCase())) {
    throw new HttpError(409, "Only pending or confirmed appointments can be cancelled");
  }

  appointment.status = "CANCELLED";
  await appointment.save();

  const schedule = appointment.scheduleId
    ? await Schedule.findById(appointment.scheduleId).select("date status").lean()
    : null;

  if (appointment.scheduleId && appointment.slot?.startTime && appointment.slot?.endTime) {
    await Schedule.updateOne(
      { _id: appointment.scheduleId, tenantId: req.user.tenantId },
      { $inc: { "slots.$[elem].bookedCount": -1 } },
      {
        arrayFilters: [
          {
            "elem.startTime": appointment.slot.startTime,
            "elem.endTime": appointment.slot.endTime,
            "elem.bookedCount": { $gt: 0 },
          },
        ],
      }
    );
  }

  await cancelAppointmentInvoice({
    tenantId: req.user.tenantId,
    appointmentId: appointment._id,
    reason: "Patient cancelled appointment",
  });

  await createAppointmentCancelledNotification({
    tenantId: req.user.tenantId,
    patient: profile,
    appointment,
    schedule,
    actorLabel: "Benh nhan",
  });

  res.json({ item: appointment });
});

const getMyWaitStatus = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await Appointment.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
    status: { $in: ["PENDING", "CONFIRMED", "CHECKED_IN", "DONE"] },
  })
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date status")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  const decorated = await Promise.all(
    items.map(async (item) => ({
      ...item,
      waitStatus: await buildAppointmentWaitStatus(req.user.tenantId, item),
    }))
  );

  res.json({ items: decorated });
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
    .populate("finalizedByStaffId", "fullName specialties")
    .populate("verifiedByStaffId", "fullName specialties")
    .populate("statusHistory.actorStaffId", "fullName specialties")
    .lean();

  const visibleItems = items
    .map((item) => decorateLabResult(item))
    .filter((item) => canPatientViewLab(item))
    .sort((left, right) => {
      const leftTime = getLabSortDate(left) ? new Date(getLabSortDate(left)).getTime() : 0;
      const rightTime = getLabSortDate(right) ? new Date(getLabSortDate(right)).getTime() : 0;
      if (rightTime !== leftTime) return rightTime - leftTime;
      return String(right._id || "").localeCompare(String(left._id || ""));
    });

  res.json({ items: visibleItems });
});

const getMyPrescriptions = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await Prescription.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate(PRESCRIPTION_POPULATE_OPTIONS)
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
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  res.json({ items: items.map(serializeInvoice) });
});

const payMyPayment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { id } = req.params;
  const requestedAmount = Number(req.body?.amount || 0);

  const invoice = await Payment.findOne({
    _id: id,
    tenantId: req.user.tenantId,
    patientId: profile._id,
  });

  if (!invoice) {
    throw new HttpError(404, "Invoice not found");
  }

  const invoiceView = serializeInvoice(invoice);
  const stage = invoiceView.depositDue > 0 ? "DEPOSIT" : "FINAL";
  const dueAmount = invoiceView.depositDue > 0 ? invoiceView.depositDue : invoiceView.balanceDue;

  if (dueAmount <= 0) {
    throw new HttpError(409, "Invoice has no outstanding amount");
  }

  const amount = requestedAmount > 0 ? Math.min(requestedAmount, dueAmount) : dueAmount;
  await recordPayment(invoice, {
    amount,
    stage,
    method: "MOCK",
    note: stage === "DEPOSIT" ? "Patient portal deposit payment" : "Patient portal settlement payment",
  });

  res.json({ item: serializeInvoice(invoice) });
});

const getMyNotifications = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  await processDueNotifications({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  });

  const items = await Notification.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items });
});

const markMyNotificationRead = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { id } = req.params;

  const item = await Notification.findOneAndUpdate(
    {
      _id: id,
      tenantId: req.user.tenantId,
      patientId: profile._id,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { new: true }
  ).lean();

  if (!item) {
    throw new HttpError(404, "Notification not found");
  }

  res.json({ item });
});

module.exports = {
  createMyAppointment,
  getMyProfile,
  updateMyProfile,
  getMyAppointments,
  rescheduleMyAppointment,
  cancelMyAppointment,
  getMyWaitStatus,
  getMyMedicalRecords,
  getMyLabResults,
  getMyPrescriptions,
  getMyPayments,
  payMyPayment,
  getMyNotifications,
  markMyNotificationRead,
};
