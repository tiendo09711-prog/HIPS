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
  updateMyProfile,
  createMyAppointment,
  payMyPayment,
} = require("../controllers/patient.controller");

const router = express.Router();

router.use(authRequired);
router.use(requireRole("PATIENT"));

router.get("/profile", getMyProfile);
router.put("/profile", updateMyProfile);
router.get("/appointments", getMyAppointments);
router.post("/appointments", createMyAppointment);
router.get("/records", getMyMedicalRecords);
router.get("/labs", getMyLabResults);
router.get("/prescriptions", getMyPrescriptions);
router.get("/payments", getMyPayments);
router.post("/payments/:paymentId/pay", payMyPayment);

module.exports = router;
