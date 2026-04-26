const { asyncHandler } = require("../utils/asyncHandler");
const publicService = require("../services/public.service");

const listNews = asyncHandler(async (req, res) => {
  const result = await publicService.getNewsList(req);
  res.json(result);
});

const getNewsBySlug = asyncHandler(async (req, res) => {
  const item = await publicService.getNewsDetail(req);
  res.json({ item });
});

const listDepartments = asyncHandler(async (req, res) => {
  const result = await publicService.getDepartmentList(req);
  res.json(result);
});

const getDepartment = asyncHandler(async (req, res) => {
  const result = await publicService.getDepartmentDetail(req);
  res.json(result);
});

const listDoctors = asyncHandler(async (req, res) => {
  const result = await publicService.getDoctorList(req);
  res.json(result);
});

const getDoctor = asyncHandler(async (req, res) => {
  const item = await publicService.getDoctorDetail(req);
  res.json({ item });
});

const listSchedules = asyncHandler(async (req, res) => {
  const result = await publicService.getScheduleList(req);
  res.json(result);
});

const createAppointment = asyncHandler(async (req, res) => {
  const result = await publicService.createPublicAppointment(req);
  res.status(201).json(result);
});

const getAppointmentByCode = asyncHandler(async (req, res) => {
  const item = await publicService.getAppointmentDetail(req);
  res.json({ item });
});

const getTenantSettings = asyncHandler(async (req, res) => {
  const item = await publicService.getTenantSettings(req);
  res.json({ item });
});

module.exports = {
  getTenantSettings,
  listNews,
  getNewsBySlug,
  listDepartments,
  getDepartment,
  listDoctors,
  getDoctor,
  listSchedules,
  createAppointment,
  getAppointmentByCode,
};
