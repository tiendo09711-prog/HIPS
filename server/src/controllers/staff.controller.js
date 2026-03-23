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

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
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

async function mustAppointmentOfCurrentStaff(req, appointmentId) {
  if (!isValidObjectId(appointmentId)) throw new HttpError(400, "Invalid appointment id");

  const staffProfile = await getStaffProfileByUser(req);
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    tenantId: req.user.tenantId,
    staffId: staffProfile._id,
  })
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .lean();

  if (!appointment) throw new HttpError(404, "Appointment not found for current staff");

  return { staffProfile, appointment };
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
  const profile = await getStaffProfileByUser(req);
  res.json({
    item: {
      ...profile,
      department: profile.departmentId
        ? {
            _id: profile.departmentId._id,
            name: profile.departmentId.name,
            location: profile.departmentId.location,
            phone: profile.departmentId.phone,
          }
        : null,
      departmentId: profile.departmentId?._id || profile.departmentId,
    },
  });
});

const getMySchedules = asyncHandler(async (req, res) => {
  const profile = await getStaffProfileByUser(req);
  const items = await Schedule.find({
    tenantId: req.user.tenantId,
    staffId: profile._id,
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
  const profile = await getStaffProfileByUser(req);
  const items = await Appointment.find({
    tenantId: req.user.tenantId,
    staffId: profile._id,
  })
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items: items.map(mapAppointment) });
});

const getAppointmentContext = asyncHandler(async (req, res) => {
  const { appointment } = await mustAppointmentOfCurrentStaff(req, req.params.id);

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
  });
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const allowed = ["PENDING", "CONFIRMED", "CHECKED_IN", "CANCELLED", "DONE"];
  const { staffProfile, appointment } = await mustAppointmentOfCurrentStaff(req, req.params.id);
  const status = String(req.body?.status || "").trim().toUpperCase();
  if (!allowed.includes(status)) throw new HttpError(400, "Invalid appointment status");

  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, tenantId: req.user.tenantId, staffId: staffProfile._id },
    { $set: { status } },
    { new: true }
  )
    .populate("patientId", "fullName phone email address identityNo emergencyContact")
    .populate("departmentId", "name location phone")
    .populate("scheduleId", "date slots status")
    .lean();

  if (["CHECKED_IN", "DONE"].includes(status)) {
    const encounter = await ensureEncounterForAppointment(req, updated, staffProfile);
    await Encounter.findByIdAndUpdate(encounter._id, {
      $set: { status: status === "DONE" ? "FINISHED" : "IN_PROGRESS" },
    });
  }

  res.json({ item: mapAppointment(updated) });
});

const upsertMedicalRecord = asyncHandler(async (req, res) => {
  const { appointmentId, patientId, chiefComplaint = "", diagnosis = {}, clinicalNotes = "", vitalSigns = {}, attachments = [] } = req.body || {};
  const { staffProfile, appointment } = await mustAppointmentOfCurrentStaff(req, appointmentId);
  if (String(appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, appointment, staffProfile);

  const item = await MedicalRecord.findOneAndUpdate(
    { tenantId: req.user.tenantId, encounterId: encounter._id },
    {
      $set: {
        tenantId: req.user.tenantId,
        encounterId: encounter._id,
        patientId,
        chiefComplaint,
        diagnosis: {
          code: diagnosis?.code || "",
          name: diagnosis?.name || "",
        },
        clinicalNotes,
        vitalSigns: {
          bp: vitalSigns?.bp || "",
          pulse: vitalSigns?.pulse ?? null,
          temp: vitalSigns?.temp ?? null,
          spo2: vitalSigns?.spo2 ?? null,
          weight: vitalSigns?.weight ?? null,
        },
        attachments: Array.isArray(attachments) ? attachments : [],
        updatedBy: req.user.id,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdBy: req.user.id },
    },
    { upsert: true, new: true }
  ).lean();

  res.json({ item });
});

const createLab = asyncHandler(async (req, res) => {
  const { appointmentId, patientId, items = [], status = "FINAL", note = "", resultAt = null } = req.body || {};
  const { staffProfile, appointment } = await mustAppointmentOfCurrentStaff(req, appointmentId);
  if (String(appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, appointment, staffProfile);

  const item = await LabResult.create({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    patientId,
    orderedByStaffId: staffProfile._id,
    items,
    status,
    note,
    resultAt: resultAt ? new Date(resultAt) : new Date(),
  });

  res.status(201).json({ item });
});

const updateLab = asyncHandler(async (req, res) => {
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
  res.json({ item });
});

const createPrescription = asyncHandler(async (req, res) => {
  const { appointmentId, patientId, medications = [], status = "ISSUED" } = req.body || {};
  const { staffProfile, appointment } = await mustAppointmentOfCurrentStaff(req, appointmentId);
  if (String(appointment.patientId._id) !== String(patientId)) {
    throw new HttpError(400, "patientId does not match appointment");
  }

  const encounter = await ensureEncounterForAppointment(req, appointment, staffProfile);

  const item = await Prescription.create({
    tenantId: req.user.tenantId,
    encounterId: encounter._id,
    patientId,
    prescribedByStaffId: staffProfile._id,
    medications,
    status,
    createdAt: new Date(),
  });

  res.status(201).json({ item });
});

const updatePrescription = asyncHandler(async (req, res) => {
  const { medications = [], status = "ISSUED" } = req.body || {};
  const item = await Prescription.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.user.tenantId },
    { $set: { medications, status } },
    { new: true }
  ).lean();

  if (!item) throw new HttpError(404, "Prescription not found");
  res.json({ item });
});

module.exports = {
  getMyStaffProfile,
  getMySchedules,
  getMyAppointments,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  createLab,
  updateLab,
  createPrescription,
  updatePrescription,
};
