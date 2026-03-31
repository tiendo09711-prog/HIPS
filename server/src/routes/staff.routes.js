const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
const { requireRole } = require("../middlewares/requireRole");
const {
  getMyStaffProfile,
  changeMyPassword,
  getMySchedules,
  getMyAppointments,
  getLabWorklist,
  getPrescriptionWorklist,
  getPaymentWorklist,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  createLabOrder,
  collectLabSample,
  startLabProcessing,
  upsertLabResults,
  finalizeLabResult,
  verifyLabResult,
  cancelLabResult,
  createPrescription,
  updatePrescription,
  approvePrescription,
  dispensePrescription,
  collectPayment,
} = require("../controllers/staff.controller");

const router = express.Router();

router.use(authRequired);
router.use(requireRole("STAFF"));

router.get("/profile", getMyStaffProfile);
router.post("/change-password", changeMyPassword);
router.get("/schedules", getMySchedules);
router.get("/appointments", getMyAppointments);
router.get("/labs/worklist", getLabWorklist);
router.get("/prescriptions/worklist", getPrescriptionWorklist);
router.get("/payments/worklist", getPaymentWorklist);
router.get("/appointments/:id/context", getAppointmentContext);
router.patch("/appointments/:id/status", updateAppointmentStatus);

router.post("/medical-records/upsert", upsertMedicalRecord);
router.post("/labs/orders", createLabOrder);
router.post("/labs/:id/collect", collectLabSample);
router.post("/labs/:id/start-processing", startLabProcessing);
router.put("/labs/:id/results", upsertLabResults);
router.post("/labs/:id/finalize", finalizeLabResult);
router.post("/labs/:id/verify", verifyLabResult);
router.post("/labs/:id/cancel", cancelLabResult);
router.post("/prescriptions", createPrescription);
router.put("/prescriptions/:id", updatePrescription);
router.post("/prescriptions/:id/approve", approvePrescription);
router.post("/prescriptions/:id/dispense", dispensePrescription);
router.post("/payments/:id/collect", collectPayment);

module.exports = router;
