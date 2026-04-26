const express = require('express');
const { authRequired } = require('../middlewares/authRequired');
const { requirePermission } = require('../middlewares/requirePermission');
const { requireRole } = require('../middlewares/requireRole');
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
  adminListUsers,
  adminCreateUser,
  adminUpdateUser,
  adminDeleteUser,
  adminGetAuditLogs,
  adminGetPatientAuditView,
  adminGetStaffAuditView,
  adminListDrugInventory,
  adminGetPharmacyRevenue,
  adminGetStats,
  adminGetSettings,
  adminUpdateSettings,
} = require('../controllers/admin.controller');

const router = express.Router();
router.use(authRequired, requireRole('ADMIN'));

router.get('/stats', requirePermission('REPORT_VIEW'), adminGetStats);
router.get('/audit-logs', requirePermission('REPORT_VIEW'), adminGetAuditLogs);
router.get('/audit/patients', requirePermission('REPORT_VIEW'), adminGetPatientAuditView);
router.get('/audit/staff', requirePermission('REPORT_VIEW'), adminGetStaffAuditView);
router.get('/drug-inventory', requirePermission('REPORT_VIEW'), adminListDrugInventory);
router.get('/pharmacy-revenue', requirePermission('REPORT_VIEW'), adminGetPharmacyRevenue);
router.get('/settings', adminGetSettings);
router.put('/settings', adminUpdateSettings);

router.get('/users', requirePermission('USER_MANAGE'), adminListUsers);
router.post('/users', requirePermission('USER_MANAGE'), adminCreateUser);
router.put('/users/:id', requirePermission('USER_MANAGE'), adminUpdateUser);
router.delete('/users/:id', requirePermission('USER_MANAGE'), adminDeleteUser);

router.get('/news', requirePermission('NEWS_MANAGE'), adminListNews);
router.post('/news', requirePermission('NEWS_MANAGE'), adminCreateNews);
router.put('/news/:id', requirePermission('NEWS_MANAGE'), adminUpdateNews);
router.delete('/news/:id', requirePermission('NEWS_MANAGE'), adminDeleteNews);

router.get('/departments', requirePermission('DEPARTMENT_MANAGE'), adminListDepartments);
router.post('/departments', requirePermission('DEPARTMENT_MANAGE'), adminCreateDepartment);
router.put('/departments/:id', requirePermission('DEPARTMENT_MANAGE'), adminUpdateDepartment);
router.delete('/departments/:id', requirePermission('DEPARTMENT_MANAGE'), adminDeleteDepartment);

router.get('/doctors', requirePermission('DEPARTMENT_MANAGE'), adminListDoctors);
router.post('/doctors', requirePermission('DEPARTMENT_MANAGE'), adminCreateDoctor);
router.put('/doctors/:id', requirePermission('DEPARTMENT_MANAGE'), adminUpdateDoctor);
router.delete('/doctors/:id', requirePermission('DEPARTMENT_MANAGE'), adminDeleteDoctor);

router.get('/schedules', requirePermission('DEPARTMENT_MANAGE'), adminListSchedules);
router.post('/schedules', requirePermission('DEPARTMENT_MANAGE'), adminCreateSchedule);
router.put('/schedules/:id', requirePermission('DEPARTMENT_MANAGE'), adminUpdateSchedule);
router.delete('/schedules/:id', requirePermission('DEPARTMENT_MANAGE'), adminDeleteSchedule);

module.exports = router;
