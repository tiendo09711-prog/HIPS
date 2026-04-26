const express = require("express");
const publicController = require("../controllers/public.controller");

const router = express.Router();

router.get("/settings", publicController.getTenantSettings);
router.get("/news", publicController.listNews);
router.get("/news/:slug", publicController.getNewsBySlug);

router.get("/departments", publicController.listDepartments);
router.get("/departments/:id", publicController.getDepartment);

router.get("/doctors", publicController.listDoctors);
router.get("/doctors/:id", publicController.getDoctor);

router.get("/schedules", publicController.listSchedules);

router.post("/appointments", publicController.createAppointment);
router.get("/appointments/:bookingCode", publicController.getAppointmentByCode);

module.exports = router;
