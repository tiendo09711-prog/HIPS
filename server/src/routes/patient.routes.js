const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
const { requireRole } = require("../middlewares/requireRole");
const {
  getMyProfile,
  getMyAppointments,
  getMyMedicalRecords,
  getMyLabResults,
  getMyPrescriptions,
  getMyPayments,
} = require("../controllers/patient.controller");

const router = express.Router();

router.use(authRequired);
router.use(requireRole("PATIENT"));

router.get("/profile", getMyProfile);
router.get("/appointments", getMyAppointments);
router.get("/records", getMyMedicalRecords);
router.get("/labs", getMyLabResults);
router.get("/prescriptions", getMyPrescriptions);
router.get("/payments", getMyPayments);

module.exports = router;