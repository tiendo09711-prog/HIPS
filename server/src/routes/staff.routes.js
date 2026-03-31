const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
const { requireRole } = require("../middlewares/requireRole");
const {
  getMyStaffProfile,
  changeMyPassword,
  getMySchedules,
  getMyAppointments,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  uploadMedicalRecordAttachment,
  createLab,
  updateLab,
  createPrescription,
  updatePrescription,
} = require("../controllers/staff.controller");

const router = express.Router();

router.use(authRequired);
router.use(requireRole("STAFF"));

router.get("/profile", getMyStaffProfile);
router.post("/change-password", changeMyPassword);
router.get("/schedules", getMySchedules);
router.get("/appointments", getMyAppointments);
router.get("/appointments/:id/context", getAppointmentContext);
router.patch("/appointments/:id/status", updateAppointmentStatus);

router.post("/medical-records/upsert", upsertMedicalRecord);
router.post("/medical-records/attachments", uploadMedicalRecordAttachment);
router.post("/labs", createLab);
router.put("/labs/:id", updateLab);
router.post("/prescriptions", createPrescription);
router.put("/prescriptions/:id", updatePrescription);

module.exports = router;
