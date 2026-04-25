const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
const { requireRole } = require("../middlewares/requireRole");
const {
  getMyProfile,
  updateMyProfile,
  getMyAppointments,
  createMyAppointment,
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
} = require("../controllers/patient.controller");

const router = express.Router();

router.use(authRequired);
router.use(requireRole("PATIENT"));

router.get("/profile", getMyProfile);
router.put("/profile", updateMyProfile);
router.get("/appointments", getMyAppointments);
router.post("/appointments", createMyAppointment);
router.patch("/appointments/:id/reschedule", rescheduleMyAppointment);
router.patch("/appointments/:id/cancel", cancelMyAppointment);
router.get("/wait-status", getMyWaitStatus);
router.get("/records", getMyMedicalRecords);
router.get("/labs", getMyLabResults);
router.get("/prescriptions", getMyPrescriptions);
router.get("/payments", getMyPayments);
router.post("/payments/:id/pay", payMyPayment);
router.get("/notifications", getMyNotifications);
router.patch("/notifications/read-all", markAllMyNotificationsRead);
router.patch("/notifications/:id/read", markMyNotificationRead);

module.exports = router;
