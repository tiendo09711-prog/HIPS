const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { PatientProfile } = require("../models/PatientProfile");
const { Appointment } = require("../models/Appointment");
const { Schedule } = require("../models/Schedule");
const { Encounter } = require("../models/Encounter");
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
const { normalizeProfileFields, trimText } = require("../utils/patientProfilePayload");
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
    ...normalizeProfileFields(body),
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

function pushGroupedItem(map, key, value) {
  if (!key) return;
  if (!map.has(key)) {
    map.set(key, []);
  }
  map.get(key).push(value);
}

async function decorateAppointmentsWithVisitHistory(tenantId, patientId, appointments = []) {
  if (!appointments.length) return [];

  const appointmentIds = appointments.map((item) => item._id);
  const encounters = await Encounter.find({
    tenantId,
    patientId,
    appointmentId: { $in: appointmentIds },
  })
    .sort({ encounterAt: -1, _id: -1 })
    .lean();

  const encounterByAppointment = new Map(encounters.map((item) => [String(item.appointmentId), item]));
  const encounterIds = encounters.map((item) => item._id);

  const [medicalRecords, labs, prescriptions, payments] = await Promise.all([
    encounterIds.length
      ? MedicalRecord.find({
          tenantId,
          patientId,
          encounterId: { $in: encounterIds },
        })
          .sort({ updatedAt: -1, _id: -1 })
          .lean()
      : [],
    encounterIds.length
      ? LabResult.find({
          tenantId,
          patientId,
          encounterId: { $in: encounterIds },
        })
          .populate("orderedByStaffId", "fullName specialties")
          .populate("finalizedByStaffId", "fullName specialties")
          .populate("verifiedByStaffId", "fullName specialties")
          .populate("statusHistory.actorStaffId", "fullName specialties")
          .sort({ updatedAt: -1, _id: -1 })
          .lean()
      : [],
    encounterIds.length
      ? Prescription.find({
          tenantId,
          patientId,
          encounterId: { $in: encounterIds },
        })
          .populate(PRESCRIPTION_POPULATE_OPTIONS)
          .sort({ createdAt: -1, _id: -1 })
          .lean()
      : [],
    Payment.find({
      tenantId,
      patientId,
      appointmentId: { $in: appointmentIds },
    }).lean(),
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
    .filter((item) => canPatientViewLab(item))
    .forEach((item) => {
      pushGroupedItem(labsByEncounter, String(item.encounterId || ""), item);
    });

  const prescriptionsByEncounter = new Map();
  prescriptions.forEach((item) => {
    pushGroupedItem(prescriptionsByEncounter, String(item.encounterId || ""), item);
  });

  const paymentByAppointment = new Map(payments.map((item) => [String(item.appointmentId || ""), item]));

  return appointments.map((appointment) => {
    const encounter = encounterByAppointment.get(String(appointment._id)) || null;
    const encounterKey = String(encounter?._id || "");
    const medicalRecord = medicalRecordByEncounter.get(encounterKey) || null;
    const invoice = paymentByAppointment.get(String(appointment._id)) || null;
    const billing = invoice
      ? serializeInvoice(invoice, {
          includeDepositAction: false,
          includeBalanceAction: false,
        })
      : null;

    return {
      ...appointment,
      billing,
      visitHistory: {
        encounter,
        medicalRecord,
        labs: labsByEncounter.get(encounterKey) || [],
        prescriptions: prescriptionsByEncounter.get(encounterKey) || [],
        paymentStatus: billing?.settlementStatus || "UNBILLED",
        paymentSummary: billing?.paymentSummary || null,
        chargeSummary: billing?.chargeSummary || null,
        hasVisitData: Boolean(encounter || medicalRecord || billing),
      },
    };
  });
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

  res.json({
    items: await decorateAppointmentsWithVisitHistory(req.user.tenantId, profile._id, items),
  });
});

const createMyAppointment = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const { scheduleId, departmentId, staffId, slot, reason, paymentConfirmed } = req.body || {};

  const { appointment, schedule, invoice } = await bookAppointmentForPatient({
    tenantId: req.user.tenantId,
    patientDoc: profile,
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
        note: "Patient portal mock payment",
      });
    }
  }

  res.status(201).json({
    bookingCode: appointment.bookingCode,
    paymentCompleted: Boolean(paymentConfirmed),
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
  const { scheduleId, departmentId, staffId, slot, reason, paymentConfirmed } = req.body || {};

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

  if (!paymentConfirmed) {
    throw new HttpError(400, "Payment confirmation is required for rescheduling");
  }

  const currentScheduleId = String(appointment.scheduleId?._id || appointment.scheduleId || "");
  const currentScheduleDate = String(appointment.scheduleId?.date || "");
  const currentStaffId = String(appointment.staffId?._id || appointment.staffId || "");
  const currentSlotKey = `${appointment.slot?.startTime || ""}-${appointment.slot?.endTime || ""}`;
  const nextSlotKey = `${slot?.startTime || ""}-${slot?.endTime || ""}`;

  const { schedule: nextSchedule, slot: nextSlot } = await findScheduleForBooking({
    tenantId: req.user.tenantId,
    scheduleId,
    slot,
  });

  const nextScheduleId = String(nextSchedule?._id || scheduleId || "");
  const nextScheduleDate = String(nextSchedule?.date || "");
  const nextStaffId = String(staffId || nextSchedule?.staffId || "");

  const isSameDoctorAndSlot =
    currentScheduleDate &&
    currentScheduleDate === nextScheduleDate &&
    currentStaffId &&
    currentStaffId === nextStaffId &&
    currentSlotKey === nextSlotKey;

  if (isSameDoctorAndSlot || (!currentStaffId && nextScheduleId === currentScheduleId && currentSlotKey === nextSlotKey)) {
    throw new HttpError(409, "Appointment is already booked for this doctor and slot");
  }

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
        rescheduledAt: new Date(),
        rescheduleCount: Number(appointment.rescheduleCount || 0) + 1,
      },
    },
    { new: true }
  )
    .populate("patientId", "fullName phone email")
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .populate("scheduleId", "date status")
    .lean();

  const invoice = await syncAppointmentBilling({
    tenantId: req.user.tenantId,
    patientId: profile._id,
    appointmentId: updated._id,
    appointmentLabel: `${nextSchedule.date} ${nextSlot.startTime}-${nextSlot.endTime}`,
    rescheduleFeeCount: updated.rescheduleCount || 0,
  });

  const invoiceView = serializeInvoice(invoice);
  if (invoiceView.depositDue > 0) {
    await recordPayment(invoice, {
      amount: invoiceView.depositDue,
      stage: "DEPOSIT",
      method: "MOCK_QR",
      note: "Patient portal reschedule payment",
    });
  }

  await createAppointmentScheduleChangedNotifications({
    tenantId: req.user.tenantId,
    appointments: [updated],
    beforeSchedule: appointment.scheduleId || null,
    afterSchedule: nextSchedule,
  });

  res.json({
    bookingCode: updated.bookingCode,
    paymentCompleted: true,
    item: {
      ...updated,
      billing: serializeInvoice(invoice),
    },
  });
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
  appointment.cancelledAt = new Date();
  appointment.cancelledByRole = "PATIENT";
  appointment.noShowReportedAt = null;
  appointment.noShowReportedByRole = "";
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
    actorLabel: "Bệnh nhân",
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

  res.json({
    items: items.map((item) =>
      serializeInvoice(item, {
        includeDepositAction: false,
        includeBalanceAction: false,
      })
    ),
  });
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
  const stage = "DEPOSIT";
  const dueAmount = invoiceView.depositDue;

  if (dueAmount <= 0) {
    throw new HttpError(409, "Khoản thanh toán còn lại sau khám do thu ngân xử lý trên staff portal");
  }

  const amount = requestedAmount > 0 ? Math.min(requestedAmount, dueAmount) : dueAmount;
  await recordPayment(invoice, {
    amount,
    stage,
    method: "MOCK",
    note: "Patient portal deposit payment",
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

const markAllMyNotificationsRead = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  const readAt = new Date();

  await Notification.updateMany(
    {
      tenantId: req.user.tenantId,
      patientId: profile._id,
      isRead: { $ne: true },
    },
    {
      $set: {
        isRead: true,
        readAt,
        updatedAt: readAt,
      },
    }
  );

  res.json({ success: true, readAt });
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
  markAllMyNotificationsRead,
};
