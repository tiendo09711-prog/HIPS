const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { User } = require("../models/User");
const { PatientProfile } = require("../models/PatientProfile");
const { Appointment } = require("../models/Appointment");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { Payment } = require("../models/Payment");
const { Schedule } = require("../models/Schedule");
const { makeBookingCode } = require("../utils/bookingCode");
const { normalizePhone, makeSyntheticPatientEmail } = require("../services/auth.service");

function isValidObjectId(id) {
  return /^[a-f\d]{24}$/i.test(String(id || ""));
}

function notDeletedFilter() {
  return { isDeleted: { $ne: true } };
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

  return profile;
}

const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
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
    .populate("scheduleId", "date")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({
    items: items.map((item) => ({
      ...item,
      department: item.departmentId || null,
      staff: item.staffId || null,
      schedule: item.scheduleId || null,
      departmentId: item.departmentId?._id || item.departmentId || null,
      staffId: item.staffId?._id || item.staffId || null,
      scheduleId: item.scheduleId?._id || item.scheduleId || null,
      date: item.scheduleId?.date || item.date || "",
    })),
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

  if (!/^\d{9,11}$/.test(nextPhone)) {
    throw new HttpError(400, "phone is invalid");
  }

  const conflictProfile = await PatientProfile.findOne({
    tenantId: req.user.tenantId,
    phone: nextPhone,
    _id: { $ne: profile._id },
    isDeleted: { $ne: true },
  }).lean();

  if (conflictProfile) {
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

  if (!scheduleId || !isValidObjectId(scheduleId)) {
    throw new HttpError(400, "scheduleId invalid");
  }

  if (!slot?.startTime || !slot?.endTime) {
    throw new HttpError(400, "slot.startTime & slot.endTime are required");
  }

  const schedule = await Schedule.findOne({
    _id: scheduleId,
    tenantId: req.user.tenantId,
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

  const existingAppointment = await Appointment.findOne({
    tenantId: req.user.tenantId,
    patientId: profile._id,
    scheduleId: schedule._id,
    "slot.startTime": slot.startTime,
    "slot.endTime": slot.endTime,
    status: { $nin: ["CANCELLED"] },
  }).lean();

  if (existingAppointment) {
    throw new HttpError(409, "You already booked this slot");
  }

  let bookingCode = makeBookingCode("BK");
  for (let i = 0; i < 3; i += 1) {
    const exists = await Appointment.findOne({ tenantId: req.user.tenantId, bookingCode }).lean();
    if (!exists) break;
    bookingCode = makeBookingCode("BK");
  }

  const appointment = await Appointment.create({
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

  await Schedule.updateOne(
    { _id: schedule._id, tenantId: req.user.tenantId, status: "OPEN" },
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
  payMyPayment,
};
