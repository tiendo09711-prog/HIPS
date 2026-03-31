const express = require('express');
const { authRequired } = require('../middlewares/authRequired');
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
  adminGetUserDetail,
  adminCreateUser,
  adminUpdateUser,
  adminDeleteUser,
  adminGetStats,
  adminGetSettings,
  adminUpdateSettings,
} = require('../controllers/admin.controller');

const router = express.Router();
router.use(authRequired, requireRole('ADMIN'));

router.get('/stats', adminGetStats);
router.get('/settings', adminGetSettings);
router.put('/settings', adminUpdateSettings);

router.get('/users', adminListUsers);
router.get('/users/:id', adminGetUserDetail);
router.post('/users', adminCreateUser);
router.put('/users/:id', adminUpdateUser);
router.delete('/users/:id', adminDeleteUser);

router.get('/news', adminListNews);
router.post('/news', adminCreateNews);
router.put('/news/:id', adminUpdateNews);
router.delete('/news/:id', adminDeleteNews);

router.get('/departments', adminListDepartments);
router.post('/departments', adminCreateDepartment);
router.put('/departments/:id', adminUpdateDepartment);
router.delete('/departments/:id', adminDeleteDepartment);

router.get('/doctors', adminListDoctors);
router.post('/doctors', adminCreateDoctor);
router.put('/doctors/:id', adminUpdateDoctor);
router.delete('/doctors/:id', adminDeleteDoctor);

router.get('/schedules', adminListSchedules);
router.post('/schedules', adminCreateSchedule);
router.put('/schedules/:id', adminUpdateSchedule);
router.delete('/schedules/:id', adminDeleteSchedule);

module.exports = router;
