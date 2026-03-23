const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");
const { slugify } = require("../utils/slugify");

const { NewsPost } = require("../models/NewsPost");
const { Department } = require("../models/Department");
const { StaffProfile } = require("../models/StaffProfile");
const { Schedule } = require("../models/Schedule");

function mustTenant(req) {
  const tenantId = req.user?.tenantId;
  if (!tenantId) throw new HttpError(400, "Missing tenantId from token");
  return tenantId;
}

// -------- NEWS (CRUD) --------

const adminListNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await NewsPost.find({ tenantId }).sort({ createdAt: -1, _id: -1 }).lean();
  res.json({ items });
});

const adminCreateNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { title, slug, contentHtml = "", tags = [], coverImageUrl = "", status = "DRAFT", publishedAt = null } = req.body || {};
  if (!title) throw new HttpError(400, "title is required");

  const finalSlug = (slug && String(slug).trim()) ? String(slug).trim() : slugify(title);
  const finalPublishedAt = status === "PUBLISHED" ? (publishedAt ? new Date(publishedAt) : new Date()) : null;

  const item = await NewsPost.create({
    tenantId,
    title: String(title).trim(),
    slug: finalSlug,
    contentHtml,
    tags,
    coverImageUrl,
    status,
    publishedAt: finalPublishedAt,
  });

  res.status(201).json({ item });
});

const adminUpdateNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;

  if (update.title && !update.slug) update.slug = slugify(update.title);
  if (update.status === "PUBLISHED" && !update.publishedAt) update.publishedAt = new Date();
  if (update.status !== "PUBLISHED") update.publishedAt = null;

  const item = await NewsPost.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, "News not found");
  res.json({ item });
});

const adminDeleteNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await NewsPost.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, "News not found");
  res.json({ ok: true });
});

// -------- DEPARTMENTS (CRUD) --------

const adminListDepartments = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await Department.find({ tenantId }).sort({ name: 1 }).lean();
  res.json({ items });
});

const adminCreateDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { name, description = "", location = "", phone = "", isActive = true } = req.body || {};
  if (!name) throw new HttpError(400, "name is required");

  const item = await Department.create({ tenantId, name: String(name).trim(), description, location, phone, isActive });
  res.status(201).json({ item });
});

const adminUpdateDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;

  const item = await Department.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, "Department not found");
  res.json({ item });
});

const adminDeleteDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await Department.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, "Department not found");
  res.json({ ok: true });
});

// -------- DOCTORS (CRUD) --------

const adminListDoctors = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await StaffProfile.find({ tenantId, staffType: "DOCTOR" }).sort({ fullName: 1 }).lean();
  res.json({ items });
});

const adminCreateDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { fullName, departmentId, specialties = [], phone = "", licenseNo = "", gender = "", dob = null, isActive = true } = req.body || {};
  if (!fullName) throw new HttpError(400, "fullName is required");
  if (!departmentId) throw new HttpError(400, "departmentId is required");

  const item = await StaffProfile.create({
    tenantId,
    staffType: "DOCTOR",
    fullName: String(fullName).trim(),
    departmentId,
    specialties,
    phone,
    licenseNo,
    gender,
    dob: dob ? new Date(dob) : null,
    isActive,
  });
  res.status(201).json({ item });
});

const adminUpdateDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;
  delete update.staffType; // cố định
  if (update.dob) update.dob = new Date(update.dob);

  const item = await StaffProfile.findOneAndUpdate(
    { _id: id, tenantId, staffType: "DOCTOR" },
    { $set: update },
    { new: true }
  ).lean();
  if (!item) throw new HttpError(404, "Doctor not found");
  res.json({ item });
});

const adminDeleteDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await StaffProfile.deleteOne({ _id: id, tenantId, staffType: "DOCTOR" });
  if (!result.deletedCount) throw new HttpError(404, "Doctor not found");
  res.json({ ok: true });
});

// -------- SCHEDULES (CRUD) --------

const adminListSchedules = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await Schedule.find({ tenantId }).sort({ date: 1, createdAt: 1 }).lean();
  res.json({ items });
});

const adminCreateSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { staffId, departmentId, date, slots = [], status = "OPEN" } = req.body || {};
  if (!staffId) throw new HttpError(400, "staffId is required");
  if (!departmentId) throw new HttpError(400, "departmentId is required");
  if (!date) throw new HttpError(400, "date is required (YYYY-MM-DD)");

  const item = await Schedule.create({ tenantId, staffId, departmentId, date, slots, status });
  res.status(201).json({ item });
});

const adminUpdateSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;

  const item = await Schedule.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, "Schedule not found");
  res.json({ item });
});

const adminDeleteSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await Schedule.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, "Schedule not found");
  res.json({ ok: true });
});

module.exports = {
  // news
  adminListNews,
  adminCreateNews,
  adminUpdateNews,
  adminDeleteNews,
  // departments
  adminListDepartments,
  adminCreateDepartment,
  adminUpdateDepartment,
  adminDeleteDepartment,
  // doctors
  adminListDoctors,
  adminCreateDoctor,
  adminUpdateDoctor,
  adminDeleteDoctor,
  // schedules
  adminListSchedules,
  adminCreateSchedule,
  adminUpdateSchedule,
  adminDeleteSchedule,
};
