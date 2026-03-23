const express = require("express");

const { authRequired } = require("../middlewares/authRequired");
const { requireRole } = require("../middlewares/requireRole");

const {
  adminListNews,
  adminCreateNews,
  adminUpdateNews,
  adminDeleteNews,
  adminListDepartments,
  adminCreateDepartment,
  adminUpdateDepartment,
  adminDeleteDepartment,
  adminListDoctors,
  adminCreateDoctor,
  adminUpdateDoctor,
  adminDeleteDoctor,
  adminListSchedules,
  adminCreateSchedule,
  adminUpdateSchedule,
  adminDeleteSchedule,
} = require("../controllers/admin.controller");

const router = express.Router();

// All admin routes require ADMIN role
router.use(authRequired, requireRole("ADMIN"));

// News
router.get("/news", adminListNews);
router.post("/news", adminCreateNews);
router.put("/news/:id", adminUpdateNews);
router.delete("/news/:id", adminDeleteNews);

// Departments
router.get("/departments", adminListDepartments);
router.post("/departments", adminCreateDepartment);
router.put("/departments/:id", adminUpdateDepartment);
router.delete("/departments/:id", adminDeleteDepartment);

// Doctors
router.get("/doctors", adminListDoctors);
router.post("/doctors", adminCreateDoctor);
router.put("/doctors/:id", adminUpdateDoctor);
router.delete("/doctors/:id", adminDeleteDoctor);

// Schedules
router.get("/schedules", adminListSchedules);
router.post("/schedules", adminCreateSchedule);
router.put("/schedules/:id", adminUpdateSchedule);
router.delete("/schedules/:id", adminDeleteSchedule);

module.exports = router;
