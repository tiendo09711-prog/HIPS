const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

const { PatientProfile } = require("../models/PatientProfile");
const { Appointment } = require("../models/Appointment");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { Payment } = require("../models/Payment");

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

const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);
  res.json({ item: profile });
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const profile = await getPatientProfileByUser(req);

  const items = await Appointment.find({
    tenantId: req.user.tenantId,
    patientId: profile._id,
  })
    .populate("departmentId", "name location phone")
    .populate("staffId", "fullName specialties phone")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  res.json({ items });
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

module.exports = {
  getMyProfile,
  getMyAppointments,
  getMyMedicalRecords,
  getMyLabResults,
  getMyPrescriptions,
  getMyPayments,
};