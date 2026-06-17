const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { asyncHandler } = require('../utils/asyncHandler');
const { HttpError } = require('../utils/httpError');
const { slugify } = require('../utils/slugify');

const { NewsPost } = require('../models/NewsPost');
const { Department } = require('../models/Department');
const { StaffProfile } = require('../models/StaffProfile');
const { Schedule } = require('../models/Schedule');
const { User } = require('../models/User');
const { Tenant } = require('../models/Tenant');
const { PatientProfile } = require('../models/PatientProfile');
const { Appointment } = require('../models/Appointment');
const { Encounter } = require('../models/Encounter');
const { MedicalRecord } = require('../models/MedicalRecord');
const { LabResult } = require('../models/LabResult');
const { Prescription } = require('../models/Prescription');
const { Payment } = require('../models/Payment');
const { AuditLog } = require('../models/AuditLog');
const { DrugInventory } = require('../models/DrugInventory');
const { createAppointmentScheduleChangedNotifications } = require('../services/notification.service');
const { purgeStaffByProfileId, purgeUserById } = require('../services/adminUserDeletion.service');
const { serializeInvoice } = require('../utils/billing');
const { normalizeStaffType, STAFF_TYPE, getStaffCapabilities } = require('../utils/staffCapabilities');
const { decorateScheduleWithRuntime, getEffectiveScheduleStatus } = require('../utils/scheduleRuntime');
const { getPharmacyRevenueAnalytics } = require('../utils/pharmacyRevenue');

const SCHEDULE_LOCKED_APPOINTMENT_STATUSES = ['CHECKED_IN', 'DONE', 'NO_SHOW'];

function mustTenant(req) {
  const tenantId = req.user?.tenantId;
  if (!tenantId) throw new HttpError(400, 'Missing tenantId from token');
  return tenantId;
}

function normalizeDateOnly(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function getValidDate(...values) {
  for (const value of values) {
    if (!value) continue;
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return null;
}

function toIsoDateTime(value) {
  const date = getValidDate(value);
  return date ? date.toISOString() : null;
}

function toIdString(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value?.toHexString === 'function') return value.toHexString();
  if (typeof value?.$oid === 'string') return value.$oid;
  if (typeof value === 'object' && value._id) {
    if (value._id === value) return String(value);
    return toIdString(value._id);
  }
  return String(value);
}

function pickSelectedItem(items = [], requestedId = '') {
  const normalizedRequestedId = String(requestedId || '').trim();
  if (!items.length) return null;
  if (!normalizedRequestedId) return items[0];
  return items.find((item) => toIdString(item?._id) === normalizedRequestedId) || items[0];
}

function formatSlotWindow(slot = {}, date = '') {
  const start = String(slot?.startTime || '').trim();
  const end = String(slot?.endTime || '').trim();
  const timePart = start || end ? `${start || '--:--'}-${end || '--:--'}` : '';
  return [String(date || '').trim(), timePart].filter(Boolean).join(' • ');
}

function timeToMinutes(value) {
  const match = String(value || '').trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function normalizeScheduleSlots(slots = []) {
  return Array.isArray(slots)
    ? slots.map((slot) => ({
        startTime: String(slot?.startTime || '').trim(),
        endTime: String(slot?.endTime || '').trim(),
        capacity: Number(slot?.capacity || 0),
        bookedCount: Number(slot?.bookedCount || 0),
      }))
    : [];
}

function getSlotWindow(slot) {
  const startMinutes = timeToMinutes(slot?.startTime);
  const endMinutes = timeToMinutes(slot?.endTime);
  if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes) {
    throw new HttpError(400, 'Khung gio lich kham khong hop le.');
  }
  if (Number(slot?.capacity || 0) < 1) {
    throw new HttpError(400, 'Suc chua cua moi slot phai lon hon 0.');
  }
  if (Number(slot?.bookedCount || 0) > Number(slot?.capacity || 0)) {
    throw new HttpError(400, 'So luong da dat khong duoc lon hon suc chua.');
  }
  return { startMinutes, endMinutes };
}

function slotsOverlap(left, right) {
  return left.startMinutes < right.endMinutes && right.startMinutes < left.endMinutes;
}

function assertNoInternalSlotOverlap(slots = []) {
  if (!slots.length) {
    throw new HttpError(400, 'Can it nhat mot slot lich kham.');
  }

  const windows = slots.map((slot, index) => ({
    ...getSlotWindow(slot),
    slot,
    index,
  }));

  for (let leftIndex = 0; leftIndex < windows.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < windows.length; rightIndex += 1) {
      if (slotsOverlap(windows[leftIndex], windows[rightIndex])) {
        throw new HttpError(
          409,
          `Slot ${windows[leftIndex].index + 1} bi trung gio voi slot ${windows[rightIndex].index + 1} trong cung lich kham.`
        );
      }
    }
  }

  return windows;
}

async function assertDoctorScheduleSlotsAvailable({ tenantId, staffId, date, slots = [], excludeScheduleId = null }) {
  const normalizedDate = normalizeDateOnly(date);
  if (!normalizedDate) {
    throw new HttpError(400, 'date is required (YYYY-MM-DD)');
  }

  const nextWindows = assertNoInternalSlotOverlap(slots);
  const filter = {
    tenantId,
    staffId,
    date: normalizedDate,
    isDeleted: { $ne: true },
  };

  if (excludeScheduleId) {
    filter._id = { $ne: excludeScheduleId };
  }

  const existingSchedules = await Schedule.find(filter).select('_id slots').lean();

  for (const existingSchedule of existingSchedules) {
    const existingSlots = Array.isArray(existingSchedule?.slots) ? existingSchedule.slots : [];
    const existingWindows = existingSlots.map((slot) => ({
      ...getSlotWindow(slot),
      slot,
      scheduleId: existingSchedule._id,
    }));

    for (const nextWindow of nextWindows) {
      const conflict = existingWindows.find((existingWindow) => slotsOverlap(nextWindow, existingWindow));
      if (conflict) {
        throw new HttpError(
          409,
          `Khung gio ${nextWindow.slot.startTime}-${nextWindow.slot.endTime} bi trung voi lich da co ${conflict.slot.startTime}-${conflict.slot.endTime}.`
        );
      }
    }
  }

  return normalizedDate;
}

function buildMetaList(values = []) {
  return values
    .map((value) => String(value || '').trim())
    .filter(Boolean);
}

function createTimelineItem({
  key,
  category,
  title,
  status = '',
  at = null,
  meta = [],
  details = [],
  note = '',
  scope = '',
}) {
  return {
    key,
    category,
    title,
    status,
    at: toIsoDateTime(at),
    meta: buildMetaList(meta),
    details: Array.isArray(details) ? details.filter((item) => item?.label) : [],
    note: String(note || '').trim(),
    scope: String(scope || '').trim(),
  };
}

function sortTimelineItems(items = []) {
  return [...items].sort((left, right) => {
    const leftTime = left?.at ? new Date(left.at).getTime() : 0;
    const rightTime = right?.at ? new Date(right.at).getTime() : 0;
    return rightTime - leftTime;
  });
}

function asObjectId(id, label = 'id') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new HttpError(400, `${label} is invalid`);
  }
  return new mongoose.Types.ObjectId(id);
}

async function assertScheduleEditable({ tenantId, scheduleId }) {
  const schedule = await Schedule.findOne({ _id: scheduleId, tenantId }).lean();
  if (!schedule) {
    throw new HttpError(404, 'Schedule not found');
  }

  if (getEffectiveScheduleStatus(schedule) !== 'OPEN') {
    throw new HttpError(409, 'Không thể thay đổi lịch khám đã đóng hoặc đã hết hiệu lực.');
  }

  const lockedAppointment = await Appointment.findOne({
    tenantId,
    scheduleId,
    status: { $in: SCHEDULE_LOCKED_APPOINTMENT_STATUSES },
  })
    .select('_id status')
    .lean();

  if (lockedAppointment) {
    throw new HttpError(409, 'Không thể thay đổi lịch khám khi đã có lượt hẹn từ trạng thái tiếp nhận trở lên.');
  }
}

async function assertDoctorDepartmentAssignment({ tenantId, staffId, departmentId }) {
  const staff = await StaffProfile.findOne({
    _id: staffId,
    tenantId,
    isDeleted: { $ne: true },
  }).lean();

  if (!staff) {
    throw new HttpError(404, 'Staff not found');
  }
  if (normalizeStaffType(staff.staffType) !== STAFF_TYPE.DOCTOR) {
    throw new HttpError(400, 'staffId must belong to a doctor');
  }

  const staffDepartmentId = String(staff.departmentId || '');
  if (!staffDepartmentId || staffDepartmentId !== String(departmentId || '')) {
    throw new HttpError(400, 'Selected doctor does not belong to the chosen department');
  }

  return staff;
}

function normalizeStaffTypeOrThrow(value) {
  const normalized = normalizeStaffType(value);
  const raw = String(value || '').trim().toUpperCase();
  if (raw && raw !== normalized) {
    throw new HttpError(400, 'staffType is invalid');
  }
  return normalized;
}

function getStaffAccountPrefix(staffType) {
  if (staffType === STAFF_TYPE.NURSE) return 'nurse';
  if (staffType === STAFF_TYPE.CASHIER) return 'cashier';
  if (staffType === STAFF_TYPE.PHARMACIST) return 'pharmacist';
  return 'doctor';
}

function getStaffCodePrefix(staffType) {
  if (staffType === STAFF_TYPE.NURSE) return 'NE';
  if (staffType === STAFF_TYPE.CASHIER) return 'CS';
  if (staffType === STAFF_TYPE.PHARMACIST) return 'PH';
  return 'DT';
}

function getStaffSeedEmail(username) {
  return `${username}@staff.hips.local`;
}

function normalizeOptionalCode(value) {
  return String(value || "").trim();
}

function stripSensitiveUserFields(item) {
  if (!item) return item;
  const { passwordHash, ...safeItem } = item;
  return safeItem;
}

async function resolveUserPasswordHash(rawPassword) {
  const input = String(rawPassword || '').trim();
  if (!input) {
    throw new HttpError(400, 'password is required');
  }
  if (/^\$2[aby]\$\d{2}\$/.test(input)) {
    return input;
  }
  return bcrypt.hash(input, 10);
}

function isBcryptHash(value) {
  return typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);
}

async function passwordMatchesHash(rawPassword, passwordHash) {
  const input = String(rawPassword || '');
  if (isBcryptHash(passwordHash)) {
    return bcrypt.compare(input, passwordHash);
  }
  return input === String(passwordHash || '');
}

async function verifyAdminPasswordForDestructiveAction(req, tenantId) {
  const adminPassword = String(req.body?.adminPassword || '');
  if (!adminPassword) {
    throw new HttpError(400, 'adminPassword is required');
  }

  const adminUser = await User.findOne({
    _id: req.user?.id,
    tenantId,
    role: 'ADMIN',
  })
    .select('_id passwordHash status')
    .lean();

  if (!adminUser) {
    throw new HttpError(403, 'Admin account not found');
  }

  const passwordValid = await passwordMatchesHash(adminPassword, adminUser.passwordHash);
  if (!passwordValid) {
    throw new HttpError(403, 'Mat khau admin khong dung');
  }
}

async function generateStaffAccount(tenantId, staffType) {
  const prefix = getStaffAccountPrefix(staffType);
  const users = await User.find({
    tenantId,
    role: 'STAFF',
    username: { $regex: `^${prefix}\\d+$`, $options: 'i' },
  })
    .select('username')
    .lean();

  const maxIndex = users.reduce((currentMax, item) => {
    const match = String(item.username || '').toLowerCase().match(new RegExp(`^${prefix}(\\d+)$`));
    const number = Number(match?.[1] || 0);
    return Math.max(currentMax, number);
  }, 0);

  const nextNumber = maxIndex + 1;
  const username = `${prefix}${String(nextNumber).padStart(2, '0')}`;
  return {
    username,
    password: username,
    email: getStaffSeedEmail(username),
  };
}

async function generateStaffCode(tenantId, staffType) {
  const prefix = getStaffCodePrefix(staffType);
  const items = await StaffProfile.find({
    tenantId,
    staffType,
    isDeleted: { $ne: true },
  })
    .select('staffCode')
    .lean();

  const maxIndex = items.reduce((currentMax, item) => {
    const match = String(item.staffCode || '').toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`));
    const number = Number(match?.[1] || 0);
    return Math.max(currentMax, number);
  }, 0);

  const nextIndex = Math.max(maxIndex, items.length) + 1;
  return `${prefix}${String(nextIndex).padStart(3, '0')}`;
}

const adminListNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await NewsPost.find({ tenantId }).sort({ createdAt: -1, _id: -1 }).lean();
  res.json({ items });
});

const adminCreateNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { title, slug, contentHtml = '', tags = [], coverImageUrl = '', status = 'DRAFT', publishedAt = null } = req.body || {};
  if (!title) throw new HttpError(400, 'title is required');

  const finalSlug = (slug && String(slug).trim()) ? String(slug).trim() : slugify(title);
  const finalPublishedAt = status === 'PUBLISHED' ? (publishedAt ? new Date(publishedAt) : new Date()) : null;

  const item = await NewsPost.create({
    tenantId,
    title: String(title).trim(),
    slug: finalSlug,
    contentHtml,
    tags: Array.isArray(tags) ? tags : [],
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
  if (update.status === 'PUBLISHED' && !update.publishedAt) update.publishedAt = new Date();
  if (update.status !== 'PUBLISHED') update.publishedAt = null;

  const item = await NewsPost.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'News not found');
  res.json({ item });
});

const adminDeleteNews = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await NewsPost.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, 'News not found');
  res.json({ ok: true });
});

const adminListDepartments = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await Department.find({ tenantId }).sort({ name: 1 }).lean();
  res.json({ items });
});

const adminCreateDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { departmentCode = '', name, description = '', location = '', phone = '', isActive = true } = req.body || {};
  if (!name) throw new HttpError(400, 'name is required');

  const item = await Department.create({
    tenantId,
    departmentCode: normalizeOptionalCode(departmentCode),
    name: String(name).trim(),
    description,
    location,
    phone,
    isActive,
  });
  res.status(201).json({ item });
});

const adminUpdateDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;
  if (Object.prototype.hasOwnProperty.call(update, 'departmentCode')) {
    update.departmentCode = normalizeOptionalCode(update.departmentCode);
  }

  const item = await Department.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'Department not found');
  res.json({ item });
});

const adminDeleteDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await Department.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, 'Department not found');
  res.json({ ok: true });
});

const adminListDoctors = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const requestedTypes = String(req.query?.staffTypes || '')
    .split(',')
    .map((value) => String(value || '').trim().toUpperCase())
    .filter(Boolean);
  const allowedStaffTypes = Object.values(STAFF_TYPE);
  const staffTypes = requestedTypes.length
    ? requestedTypes.filter((value) => allowedStaffTypes.includes(value))
    : allowedStaffTypes;

  const items = await StaffProfile.find({ tenantId, staffType: { $in: staffTypes }, isDeleted: { $ne: true } })
    .populate('departmentId', 'name')
    .populate('userId', 'email username role status')
    .sort({ fullName: 1 })
    .lean();
  res.json({ items });
});

const adminCreateDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const {
    fullName,
    departmentId,
    specialties = [],
    phone = '',
    licenseNo = '',
    gender = '',
    dob = null,
    isActive = true,
    staffType: rawStaffType = 'DOCTOR',
  } = req.body || {};
  if (!fullName) throw new HttpError(400, 'fullName is required');
  if (!departmentId) throw new HttpError(400, 'departmentId is required');
  const staffType = normalizeStaffTypeOrThrow(rawStaffType);

  const generatedAccount = await generateStaffAccount(tenantId, staffType);
  const generatedStaffCode = await generateStaffCode(tenantId, staffType);
  const passwordHash = await bcrypt.hash(generatedAccount.password, 10);

  const user = await User.create({
    tenantId,
    email: generatedAccount.email,
    username: generatedAccount.username,
    passwordHash,
    role: 'STAFF',
    status: isActive ? 'ACTIVE' : 'BLOCKED',
  });

  let item;
  try {
    item = await StaffProfile.create({
      tenantId,
      userId: user._id,
      staffCode: generatedStaffCode,
      staffType,
      fullName: String(fullName).trim(),
      departmentId,
      specialties: Array.isArray(specialties) ? specialties : [],
      phone,
      licenseNo,
      gender,
      dob: dob ? new Date(dob) : null,
      isActive,
    });
  } catch (error) {
    await User.deleteOne({ _id: user._id, tenantId });
    throw error;
  }

  const populatedItem = await StaffProfile.findById(item._id)
    .populate('departmentId', 'name')
    .populate('userId', 'email username role status')
    .lean();

  res.status(201).json({
    item: populatedItem,
    account: generatedAccount,
  });
});

const adminUpdateDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;
  if (update.dob) update.dob = new Date(update.dob);
  if (Object.prototype.hasOwnProperty.call(update, 'staffCode')) {
    update.staffCode = normalizeOptionalCode(update.staffCode);
  }
  if (Object.prototype.hasOwnProperty.call(update, 'staffType')) {
    update.staffType = normalizeStaffTypeOrThrow(update.staffType);
  }

  const existingProfile = await StaffProfile.findOne({ _id: id, tenantId });
  if (!existingProfile) throw new HttpError(404, 'Staff profile not found');

  const item = await StaffProfile.findOneAndUpdate(
    { _id: id, tenantId },
    { $set: update },
    { new: true }
  )
    .populate('departmentId', 'name')
    .populate('userId', 'email username role status')
    .lean();

  if (!item) throw new HttpError(404, 'Staff profile not found');

  if (existingProfile.userId && Object.prototype.hasOwnProperty.call(update, 'isActive')) {
    await User.updateOne(
      { _id: existingProfile.userId, tenantId },
      { $set: { status: update.isActive ? 'ACTIVE' : 'BLOCKED' } }
    );
  }

  res.json({ item });
});

const adminDeleteDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  await verifyAdminPasswordForDestructiveAction(req, tenantId);
  const summary = await purgeStaffByProfileId({ tenantId, staffProfileId: id });
  res.json({ ok: true, summary });
});

const adminListSchedules = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await Schedule.find({ tenantId })
    .populate('staffId', 'fullName')
    .populate('departmentId', 'name')
    .sort({ date: 1, createdAt: 1 })
    .lean();
  const scheduleIds = items.map((item) => item._id).filter(Boolean);

  const appointments = scheduleIds.length
    ? await Appointment.find({ tenantId, scheduleId: { $in: scheduleIds } })
        .populate('patientId', 'fullName phone patientCode')
        .sort({ createdAt: 1, _id: 1 })
        .lean()
    : [];

  const appointmentsByScheduleId = appointments.reduce((acc, item) => {
    const key = String(item.scheduleId || '');
    if (!key) return acc;
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  res.json({
    items: items.map((item) => ({
      ...decorateScheduleWithRuntime(item),
      appointments: appointmentsByScheduleId[String(item._id)] || [],
    })),
  });
});

const adminCreateSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { staffId, departmentId, date, slots = [], status = 'OPEN' } = req.body || {};
  if (!staffId) throw new HttpError(400, 'staffId is required');
  if (!departmentId) throw new HttpError(400, 'departmentId is required');
  if (!date) throw new HttpError(400, 'date is required (YYYY-MM-DD)');
  await assertDoctorDepartmentAssignment({ tenantId, staffId, departmentId });

  const normalizedSlots = normalizeScheduleSlots(slots);
  const normalizedDate = await assertDoctorScheduleSlotsAvailable({
    tenantId,
    staffId,
    date,
    slots: normalizedSlots,
  });

  const item = await Schedule.create({ tenantId, staffId, departmentId, date: normalizedDate, slots: normalizedSlots, status });
  res.status(201).json({ item });
});

const adminUpdateSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  await assertScheduleEditable({ tenantId, scheduleId: id });
  delete update.tenantId;
  if (update.date) update.date = normalizeDateOnly(update.date);
  if (Array.isArray(update.slots)) {
    update.slots = normalizeScheduleSlots(update.slots);
  }

  const previous = await Schedule.findOne({ _id: id, tenantId }).lean();
  if (!previous) throw new HttpError(404, 'Schedule not found');
  const nextStaffId = update.staffId || previous.staffId;
  const nextDepartmentId = update.departmentId || previous.departmentId;
  const nextDate = update.date || previous.date;
  const nextSlots = Array.isArray(update.slots) ? update.slots : previous.slots;
  await assertDoctorDepartmentAssignment({ tenantId, staffId: nextStaffId, departmentId: nextDepartmentId });
  await assertDoctorScheduleSlotsAvailable({
    tenantId,
    staffId: nextStaffId,
    date: nextDate,
    slots: nextSlots,
    excludeScheduleId: id,
  });

  const item = await Schedule.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'Schedule not found');

  if (previous.date !== item.date) {
    const appointments = await Appointment.find({
      tenantId,
      scheduleId: item._id,
      status: { $in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
    })
      .populate('patientId', 'fullName phone email')
      .populate('departmentId', 'name location phone')
      .populate('staffId', 'fullName specialties phone')
      .lean();

    await createAppointmentScheduleChangedNotifications({
      tenantId,
      appointments,
      beforeSchedule: previous,
      afterSchedule: item,
    });
  }

  res.json({ item });
});

const adminDeleteSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  await assertScheduleEditable({ tenantId, scheduleId: id });
  const result = await Schedule.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, 'Schedule not found');
  res.json({ ok: true });
});

const adminListUsers = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const items = await User.find({ tenantId }).sort({ createdAt: -1, _id: -1 }).lean();
  res.json({ items: items.map(stripSensitiveUserFields) });
});

const adminCreateUser = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { email, username, password, passwordHash, role = 'PATIENT', status = 'ACTIVE' } = req.body || {};
  if (!email) throw new HttpError(400, 'email is required');
  if (!username) throw new HttpError(400, 'username is required');
  if (!password && !passwordHash) throw new HttpError(400, 'password is required');

  const exists = await User.findOne({ $or: [{ email: String(email).toLowerCase() }, { username: String(username).trim() }] }).lean();
  if (exists) throw new HttpError(409, 'Email hoặc username đã tồn tại');

  const item = await User.create({
    tenantId,
    email: String(email).toLowerCase().trim(),
    username: String(username).trim(),
    passwordHash: await resolveUserPasswordHash(password || passwordHash),
    role,
    status,
  });

  res.status(201).json({ item: stripSensitiveUserFields(item.toObject()) });
});

const adminUpdateUser = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;
  delete update.createdAt;
  delete update.lastLoginAt;
  delete update.passwordHash;

  if (update.email) update.email = String(update.email).toLowerCase().trim();
  if (update.username) update.username = String(update.username).trim();
  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'password')) {
    update.passwordHash = await resolveUserPasswordHash(req.body.password);
  }

  if (update.email || update.username) {
    const duplicate = await User.findOne({
      _id: { $ne: id },
      $or: [
        ...(update.email ? [{ email: update.email }] : []),
        ...(update.username ? [{ username: update.username }] : []),
      ],
    }).lean();
    if (duplicate) {
      throw new HttpError(409, 'Email hoac username da ton tai');
    }
  }

  const item = await User.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'User not found');
  res.json({ item: stripSensitiveUserFields(item) });
});

const adminDeleteUser = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  if (String(id) === String(req.user?.id)) {
    throw new HttpError(400, 'Không thể xoá chính tài khoản admin đang đăng nhập');
  }
  await verifyAdminPasswordForDestructiveAction(req, tenantId);
  const summary = await purgeUserById({ tenantId, userId: id });
  res.json({ ok: true, summary });
});

const adminGetSettings = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const item = await Tenant.findById(tenantId).lean();
  if (!item) throw new HttpError(404, 'Tenant not found');
  res.json({ item });
});

const adminUpdateSettings = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const allowed = ['code', 'name', 'address', 'phone', 'isActive', 'appointmentCancelCutoffHours'];
  const update = {};
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
      update[key] = key === 'appointmentCancelCutoffHours'
        ? Math.max(Number(req.body[key] || 0), 0)
        : req.body[key];
    }
  }
  const item = await Tenant.findByIdAndUpdate(tenantId, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'Tenant not found');
  res.json({ item });
});

const adminGetAuditLogs = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const limit = Math.max(1, Math.min(Number(req.query?.limit || 50), 200));
  const auditLogs = await AuditLog.find({ tenantId: asObjectId(tenantId, 'tenantId') })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();

  res.json({ items: auditLogs });
});

const adminGetPatientAuditView = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const patients = await PatientProfile.find({ tenantId, isDeleted: { $ne: true } })
    .select('patientCode fullName phone email gender dob updatedAt createdAt')
    .sort({ fullName: 1, _id: 1 })
    .lean();

  const selectedPatient = pickSelectedItem(patients, req.query?.patientId);
  if (!selectedPatient) {
    res.json({
      item: {
        patients: [],
        selectedPatientId: '',
        selectedPatient: null,
        summary: null,
        pendingItems: [],
        timeline: [],
      },
    });
    return;
  }

  const patientId = selectedPatient._id;
  const [appointments, payments, encounters, medicalRecords, labs, prescriptions, auditLogs] = await Promise.all([
    Appointment.find({ tenantId, patientId })
      .populate('departmentId', 'name')
      .populate('staffId', 'fullName staffType')
      .populate('scheduleId', 'date status')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    Payment.find({ tenantId, patientId })
      .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
      .lean(),
    Encounter.find({ tenantId, patientId })
      .populate('staffId', 'fullName staffType')
      .populate('departmentId', 'name')
      .populate('appointmentId', 'bookingCode status slot')
      .sort({ encounterAt: -1, _id: -1 })
      .lean(),
    MedicalRecord.find({ tenantId, patientId })
      .sort({ updatedAt: -1, _id: -1 })
      .lean(),
    LabResult.find({ tenantId, patientId })
      .populate('orderedByStaffId', 'fullName staffType')
      .populate('finalizedByStaffId', 'fullName staffType')
      .populate('verifiedByStaffId', 'fullName staffType')
      .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
      .lean(),
    Prescription.find({ tenantId, patientId })
      .populate('prescribedByStaffId', 'fullName staffType')
      .populate('reviewedByStaffId', 'fullName staffType')
      .populate('dispensedByStaffId', 'fullName staffType')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    AuditLog.find({ tenantId: asObjectId(tenantId, 'tenantId'), patientId })
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
  ]);

  const appointmentById = appointments.reduce((acc, item) => {
    acc[toIdString(item._id)] = item;
    return acc;
  }, {});

  const encounterById = encounters.reduce((acc, item) => {
    acc[toIdString(item._id)] = item;
    return acc;
  }, {});

  const timeline = [
    ...appointments.map((item) =>
      createTimelineItem({
        key: `appointment-${item._id}`,
        category: 'APPOINTMENT',
        title: item.bookingCode ? `Lịch hẹn ${item.bookingCode}` : 'Lịch hẹn khám',
        status: item.status,
        at: item.createdAt,
        meta: [
          item.departmentId?.name,
          item.staffId?.fullName,
          formatSlotWindow(item.slot, item.scheduleId?.date),
        ],
        details: [
          { label: 'Mã đặt lịch', value: item.bookingCode || '-' },
          { label: 'Trạng thái', value: item.status || '-' },
          { label: 'Bác sĩ/nhân sự', value: item.staffId?.fullName || '-' },
          { label: 'Khoa/phòng', value: item.departmentId?.name || '-' },
        ],
        note: item.reason || '',
      })
    ),
    ...payments.map((item) => {
      const invoice = serializeInvoice(item, {
        includeDepositAction: false,
        includeBalanceAction: false,
      });
      const linkedAppointment = appointmentById[toIdString(item.appointmentId)] || null;
      return createTimelineItem({
        key: `payment-${item._id}`,
        category: 'PAYMENT',
        title: invoice.invoiceNumber ? `Thanh toán ${invoice.invoiceNumber}` : 'Thanh toán khám bệnh',
        status: invoice.status || item.status,
        at: getValidDate(item.lastPaymentAt, item.paidAt, item.updatedAt, item.createdAt),
        meta: [
          linkedAppointment?.bookingCode ? `Lịch hẹn ${linkedAppointment.bookingCode}` : '',
          `Đã thu ${Number(invoice.amountPaid || 0).toLocaleString('vi-VN')} đ`,
          Number(invoice.amountOutstanding || 0) > 0
            ? `Còn thiếu ${Number(invoice.amountOutstanding || 0).toLocaleString('vi-VN')} đ`
            : 'Đã tất toán',
        ],
        details: [
          { label: 'Hóa đơn', value: invoice.invoiceNumber || '-' },
          { label: 'Trạng thái', value: invoice.status || '-' },
          { label: 'Settlement', value: invoice.settlementStatus || '-' },
          { label: 'Đã thanh toán', value: `${Number(invoice.amountPaid || 0).toLocaleString('vi-VN')} đ` },
        ],
        note: item.note || '',
      });
    }),
    ...encounters.map((item) =>
      createTimelineItem({
        key: `encounter-${item._id}`,
        category: 'VISIT',
        title: item.status === 'FINISHED' ? 'Ca khám đã hoàn tất' : 'Ca khám đang xử lý',
        status: item.status,
        at: getValidDate(item.encounterAt, item.updatedAt, item.createdAt),
        meta: [
          item.staffId?.fullName,
          item.departmentId?.name,
          item.appointmentId?.bookingCode ? `Lịch hẹn ${item.appointmentId.bookingCode}` : '',
        ],
        details: [
          { label: 'Nhân sự phụ trách', value: item.staffId?.fullName || '-' },
          { label: 'Khoa/phòng', value: item.departmentId?.name || '-' },
          { label: 'Trạng thái', value: item.status || '-' },
        ],
        note: item.notes || '',
      })
    ),
    ...medicalRecords.map((item) => {
      const encounter = encounterById[toIdString(item.encounterId)] || null;
      return createTimelineItem({
        key: `record-${item._id}`,
        category: 'MEDICAL_RECORD',
        title: item.diagnosis?.name
          ? `Cập nhật bệnh án: ${item.diagnosis.name}`
          : `Cập nhật bệnh án ${item.medicalRecordCode || ''}`.trim(),
        status: item.revision ? `REV ${item.revision}` : '',
        at: getValidDate(item.updatedAt, item.createdAt),
        meta: [
          item.medicalRecordCode,
          encounter?.staffId?.fullName,
          item.chiefComplaint ? `Lý do: ${item.chiefComplaint}` : '',
        ],
        details: [
          { label: 'Mã bệnh án', value: item.medicalRecordCode || '-' },
          { label: 'Chẩn đoán', value: item.diagnosis?.name || item.diagnosis?.code || '-' },
          { label: 'Revision', value: item.revision ?? '-' },
          { label: 'Ca khám', value: encounter?.appointmentId?.bookingCode || '-' },
        ],
        note: item.clinicalNotes || '',
      });
    }),
    ...labs.map((item) =>
      createTimelineItem({
        key: `lab-${item._id}`,
        category: 'LAB',
        title: item.orderName || item.testGroup || 'Xét nghiệm',
        status: item.status,
        at: getValidDate(item.verifiedAt, item.finalizedAt, item.resultAt, item.orderedAt, item.createdAt),
        meta: [
          item.verifiedByStaffId?.fullName || item.finalizedByStaffId?.fullName || item.orderedByStaffId?.fullName,
          item.summary,
        ],
        details: [
          { label: 'Trạng thái', value: item.status || '-' },
          { label: 'Bác sĩ/KTV', value: item.verifiedByStaffId?.fullName || item.finalizedByStaffId?.fullName || item.orderedByStaffId?.fullName || '-' },
          { label: 'Bất thường', value: item.isAbnormal ? 'Có' : 'Không' },
        ],
        note: item.note || item.clinicalNote || '',
      })
    ),
    ...prescriptions.map((item) =>
      createTimelineItem({
        key: `prescription-${item._id}`,
        category: 'PRESCRIPTION',
        title: item.medications?.[0]?.drugName
          ? `Đơn thuốc ${item.medications[0].drugName}`
          : 'Đơn thuốc',
        status: item.dispensingStatus || item.status,
        at: getValidDate(item.dispensedAt, item.reviewedAt, item.createdAt),
        meta: [
          item.prescribedByStaffId?.fullName,
          item.dispensedByStaffId?.fullName ? `Phát thuốc: ${item.dispensedByStaffId.fullName}` : '',
        ],
        details: [
          { label: 'Trạng thái đơn', value: item.status || '-' },
          { label: 'Trạng thái phát thuốc', value: item.dispensingStatus || '-' },
          { label: 'Bác sĩ kê đơn', value: item.prescribedByStaffId?.fullName || '-' },
        ],
        note: item.instructionNote || item.reviewNote || '',
      })
    ),
    ...auditLogs.map((item) =>
      createTimelineItem({
        key: `audit-${item._id}`,
        category: 'AUDIT',
        title: item.action || 'Audit event',
        status: item.entity || '',
        at: item.createdAt,
        meta: [
          item.actor?.fullName || item.actor?.username || '',
          item.entity || '',
        ],
        details: [
          { label: 'Entity', value: item.entity || '-' },
          { label: 'Action', value: item.action || '-' },
          { label: 'Actor', value: item.actor?.fullName || item.actor?.username || '-' },
        ],
        note: item.summary || '',
      })
    ),
  ];

  const pendingItems = [
    ...appointments
      .filter((item) => ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(String(item.status || '').toUpperCase()))
      .map((item) => ({
        key: `pending-appointment-${item._id}`,
        type: 'APPOINTMENT',
        title: item.bookingCode ? `Lịch hẹn ${item.bookingCode}` : 'Lịch hẹn đang chờ xử lý',
        status: item.status,
        note: [item.departmentId?.name, item.staffId?.fullName, formatSlotWindow(item.slot, item.scheduleId?.date)]
          .filter(Boolean)
          .join(' • '),
      })),
    ...payments
      .map((item) => serializeInvoice(item))
      .filter((item) => Number(item.amountOutstanding || 0) > 0)
      .map((item) => ({
        key: `pending-payment-${item._id}`,
        type: 'PAYMENT',
        title: item.invoiceNumber ? `Hóa đơn ${item.invoiceNumber}` : 'Khoản thanh toán còn thiếu',
        status: item.status,
        note: `Còn thiếu ${Number(item.amountOutstanding || 0).toLocaleString('vi-VN')} đ`,
      })),
    ...labs
      .filter((item) => String(item.status || '').toUpperCase() !== 'VERIFIED')
      .map((item) => ({
        key: `pending-lab-${item._id}`,
        type: 'LAB',
        title: item.orderName || item.testGroup || 'Xét nghiệm chưa hoàn tất',
        status: item.status,
        note: item.summary || item.note || 'Đang chờ hoàn tất quy trình xét nghiệm.',
      })),
    ...prescriptions
      .filter((item) => String(item.dispensingStatus || '').toUpperCase() !== 'DISPENSED')
      .map((item) => ({
        key: `pending-prescription-${item._id}`,
        type: 'PRESCRIPTION',
        title: item.medications?.[0]?.drugName ? `Đơn ${item.medications[0].drugName}` : 'Đơn thuốc chưa hoàn tất',
        status: item.dispensingStatus || item.status,
        note: item.reviewNote || item.instructionNote || 'Đơn thuốc còn bước cần xử lý tiếp.',
      })),
  ];

  res.json({
    item: {
      patients: patients.map((item) => ({
        _id: toIdString(item._id),
        patientCode: item.patientCode || '',
        fullName: item.fullName || '',
        phone: item.phone || '',
      })),
      selectedPatientId: toIdString(selectedPatient._id),
      selectedPatient: {
        ...selectedPatient,
        dobInput: normalizeDateOnly(selectedPatient.dob),
      },
      summary: {
        appointments: appointments.length,
        payments: payments.length,
        encounters: encounters.length,
        records: medicalRecords.length,
        labs: labs.length,
        prescriptions: prescriptions.length,
        auditLogs: auditLogs.length,
        outstandingAmount: payments
          .map((item) => serializeInvoice(item))
          .reduce((sum, item) => sum + Number(item.amountOutstanding || 0), 0),
      },
      pendingItems,
      timeline: sortTimelineItems(timeline),
    },
  });
});

const adminGetStaffAuditView = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const allStaff = await StaffProfile.find({ tenantId, isDeleted: { $ne: true } })
    .populate('departmentId', 'name')
    .populate('userId', 'username status')
    .sort({ staffType: 1, fullName: 1, _id: 1 })
    .lean();

  const typeCounts = allStaff.reduce((acc, item) => {
    const key = normalizeStaffType(item.staffType);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const availableTypes = Object.values(STAFF_TYPE).filter((item) => typeCounts[item]);
  const selectedStaffType = availableTypes.includes(String(req.query?.staffType || '').trim().toUpperCase())
    ? String(req.query.staffType).trim().toUpperCase()
    : availableTypes[0] || STAFF_TYPE.DOCTOR;
  const staffOptions = allStaff.filter((item) => normalizeStaffType(item.staffType) === selectedStaffType);
  const selectedStaff = pickSelectedItem(staffOptions, req.query?.staffId);

  if (!selectedStaff) {
    res.json({
      item: {
        staffTypes: availableTypes.map((item) => ({
          value: item,
          label: getStaffCapabilities(item).label,
          count: typeCounts[item] || 0,
        })),
        staff: [],
        selectedStaffType,
        selectedStaffId: '',
        selectedStaff: null,
        summary: null,
        pendingItems: [],
        timeline: [],
        notes: [],
      },
    });
    return;
  }

  const staffId = selectedStaff._id;
  const staffUserId = selectedStaff.userId?._id || selectedStaff.userId || null;
  const departmentId = selectedStaff.departmentId?._id || selectedStaff.departmentId || null;
  const capabilities = getStaffCapabilities(selectedStaff.staffType);

  const [schedules, appointments, encounters, actedLabs, actedPrescriptions, auditLogs] = await Promise.all([
    Schedule.find({ tenantId, staffId })
      .populate('departmentId', 'name')
      .sort({ date: -1, createdAt: -1 })
      .lean(),
    Appointment.find({ tenantId, staffId })
      .populate('patientId', 'fullName patientCode phone')
      .populate('departmentId', 'name')
      .populate('scheduleId', 'date status')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    Encounter.find({ tenantId, staffId })
      .populate('patientId', 'fullName patientCode phone')
      .populate('departmentId', 'name')
      .populate('appointmentId', 'bookingCode status slot')
      .sort({ encounterAt: -1, _id: -1 })
      .lean(),
    LabResult.find({
      tenantId,
      $or: [
        { orderedByStaffId: staffId },
        { collectedByStaffId: staffId },
        { processingByStaffId: staffId },
        { resultEnteredByStaffId: staffId },
        { finalizedByStaffId: staffId },
        { verifiedByStaffId: staffId },
      ],
    })
      .populate('patientId', 'fullName patientCode')
      .populate('appointmentId', 'bookingCode status')
      .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
      .lean(),
    Prescription.find({
      tenantId,
      $or: [
        { prescribedByStaffId: staffId },
        { reviewedByStaffId: staffId },
        { dispensedByStaffId: staffId },
        { instructionConfirmedByStaffId: staffId },
      ],
    })
      .populate('patientId', 'fullName patientCode')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    AuditLog.find({
      tenantId: asObjectId(tenantId, 'tenantId'),
      $or: [
        { actorUserId: staffUserId || null },
        { 'actor.userId': staffUserId || null },
        { 'actor.staffProfileId': staffId },
      ],
    })
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
  ]);

  const encounterIds = encounters.map((item) => item._id).filter(Boolean);
  const [medicalRecords, departmentAppointments, departmentEncounters] = await Promise.all([
    encounterIds.length
      ? MedicalRecord.find({ tenantId, encounterId: { $in: encounterIds } })
          .sort({ updatedAt: -1, _id: -1 })
          .lean()
      : [],
    departmentId
      ? Appointment.find({ tenantId, departmentId })
          .populate('patientId', 'fullName patientCode')
          .populate('scheduleId', 'date status')
          .sort({ createdAt: -1, _id: -1 })
          .lean()
      : [],
    departmentId
      ? Encounter.find({ tenantId, departmentId })
          .select('_id appointmentId')
          .lean()
      : [],
  ]);

  const appointmentById = appointments.reduce((acc, item) => {
    acc[toIdString(item._id)] = item;
    return acc;
  }, {});

  const encounterById = encounters.reduce((acc, item) => {
    acc[toIdString(item._id)] = item;
    return acc;
  }, {});

  const departmentAppointmentIds = departmentAppointments.map((item) => item._id).filter(Boolean);
  const departmentEncounterIds = departmentEncounters.map((item) => item._id).filter(Boolean);

  const [departmentPayments, departmentLabs, departmentPrescriptions] = await Promise.all([
    departmentAppointmentIds.length && capabilities.canManagePayments
      ? Payment.find({ tenantId, appointmentId: { $in: departmentAppointmentIds }, status: { $ne: 'VOID' } })
          .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
          .lean()
      : [],
    departmentId && capabilities.canManageLabs
      ? LabResult.find({ tenantId, departmentId, status: { $ne: 'VERIFIED' } })
          .populate('patientId', 'fullName patientCode')
          .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
          .lean()
      : [],
    departmentEncounterIds.length && capabilities.canAccessPrescriptions
      ? Prescription.find({ tenantId, encounterId: { $in: departmentEncounterIds }, dispensingStatus: { $ne: 'DISPENSED' } })
          .populate('patientId', 'fullName patientCode')
          .sort({ createdAt: -1, _id: -1 })
          .lean()
      : [],
  ]);

  const timeline = [
    ...schedules.map((item) =>
      createTimelineItem({
        key: `schedule-${item._id}`,
        category: 'SCHEDULE',
        title: `Lịch làm việc ${item.date || ''}`.trim(),
        status: item.status,
        at: item.date ? `${item.date}T00:00:00.000Z` : getValidDate(item.updatedAt, item.createdAt),
        meta: [
          item.departmentId?.name,
          `${Array.isArray(item.slots) ? item.slots.length : 0} ca`,
        ],
        details: [
          { label: 'Ngày', value: item.date || '-' },
          { label: 'Khoa/phòng', value: item.departmentId?.name || '-' },
          { label: 'Trạng thái', value: item.status || '-' },
        ],
        note: Array.isArray(item.slots)
          ? item.slots.map((slot) => formatSlotWindow(slot)).join(', ')
          : '',
      })
    ),
    ...appointments.map((item) =>
      createTimelineItem({
        key: `staff-appointment-${item._id}`,
        category: 'APPOINTMENT',
        title: item.patientId?.fullName ? `Khám cho ${item.patientId.fullName}` : 'Lịch hẹn phụ trách',
        status: item.status,
        at: getValidDate(item.scheduleId?.date ? `${item.scheduleId.date}T${item.slot?.startTime || '00:00'}:00` : null, item.createdAt),
        meta: [
          item.patientId?.patientCode,
          item.departmentId?.name,
          formatSlotWindow(item.slot, item.scheduleId?.date),
        ],
        details: [
          { label: 'Bệnh nhân', value: item.patientId?.fullName || '-' },
          { label: 'Mã bệnh nhân', value: item.patientId?.patientCode || '-' },
          { label: 'Trạng thái', value: item.status || '-' },
          { label: 'Khoa/phòng', value: item.departmentId?.name || '-' },
        ],
        note: item.reason || '',
      })
    ),
    ...encounters.map((item) =>
      createTimelineItem({
        key: `staff-encounter-${item._id}`,
        category: 'VISIT',
        title: item.patientId?.fullName ? `Đã tiếp nhận ${item.patientId.fullName}` : 'Ca khám đã xử lý',
        status: item.status,
        at: getValidDate(item.encounterAt, item.updatedAt, item.createdAt),
        meta: [
          item.patientId?.patientCode,
          item.departmentId?.name,
          item.appointmentId?.bookingCode,
        ],
        details: [
          { label: 'Bệnh nhân', value: item.patientId?.fullName || '-' },
          { label: 'Trạng thái', value: item.status || '-' },
          { label: 'Mã lịch hẹn', value: item.appointmentId?.bookingCode || '-' },
        ],
        note: item.notes || '',
      })
    ),
    ...medicalRecords.map((item) => {
      const encounter = encounterById[toIdString(item.encounterId)] || null;
      return createTimelineItem({
        key: `staff-record-${item._id}`,
        category: 'MEDICAL_RECORD',
        title: item.diagnosis?.name
          ? `Hoàn thiện bệnh án ${item.diagnosis.name}`
          : `Cập nhật bệnh án ${item.medicalRecordCode || ''}`.trim(),
        status: item.revision ? `REV ${item.revision}` : '',
        at: getValidDate(item.updatedAt, item.createdAt),
        meta: [
          encounter?.patientId?.fullName,
          item.medicalRecordCode,
        ],
        details: [
          { label: 'Bệnh nhân', value: encounter?.patientId?.fullName || '-' },
          { label: 'Mã bệnh án', value: item.medicalRecordCode || '-' },
          { label: 'Chẩn đoán', value: item.diagnosis?.name || item.diagnosis?.code || '-' },
        ],
        note: item.clinicalNotes || '',
      });
    }),
    ...actedLabs.map((item) =>
      createTimelineItem({
        key: `staff-lab-${item._id}`,
        category: 'LAB',
        title: item.patientId?.fullName ? `Xử lý xét nghiệm cho ${item.patientId.fullName}` : (item.orderName || item.testGroup || 'Xét nghiệm'),
        status: item.status,
        at: getValidDate(item.verifiedAt, item.finalizedAt, item.resultEnteredAt, item.processingAt, item.collectedAt, item.orderedAt, item.createdAt),
        meta: [
          item.patientId?.patientCode,
          item.appointmentId?.bookingCode,
        ],
        details: [
          { label: 'Bệnh nhân', value: item.patientId?.fullName || '-' },
          { label: 'Loại xét nghiệm', value: item.orderName || item.testGroup || '-' },
          { label: 'Trạng thái', value: item.status || '-' },
        ],
        note: item.summary || item.note || '',
      })
    ),
    ...actedPrescriptions.map((item) =>
      createTimelineItem({
        key: `staff-prescription-${item._id}`,
        category: 'PRESCRIPTION',
        title: item.patientId?.fullName ? `Đơn thuốc cho ${item.patientId.fullName}` : 'Đơn thuốc',
        status: item.dispensingStatus || item.status,
        at: getValidDate(item.dispensedAt, item.reviewedAt, item.instructionConfirmedAt, item.createdAt),
        meta: [
          item.patientId?.patientCode,
          item.medications?.[0]?.drugName,
        ],
        details: [
          { label: 'Bệnh nhân', value: item.patientId?.fullName || '-' },
          { label: 'Trạng thái đơn', value: item.status || '-' },
          { label: 'Phát thuốc', value: item.dispensingStatus || '-' },
        ],
        note: item.reviewNote || item.instructionNote || '',
      })
    ),
    ...auditLogs.map((item) =>
      createTimelineItem({
        key: `staff-audit-${item._id}`,
        category: 'AUDIT',
        title: item.action || 'Audit event',
        status: item.entity || '',
        at: item.createdAt,
        meta: [item.entity || ''],
        details: [
          { label: 'Entity', value: item.entity || '-' },
          { label: 'Action', value: item.action || '-' },
        ],
        note: item.summary || '',
      })
    ),
  ];

  const pendingItems = [
    ...appointments
      .filter((item) => ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(String(item.status || '').toUpperCase()))
      .map((item) => ({
        key: `pending-staff-appointment-${item._id}`,
        type: 'APPOINTMENT',
        title: item.patientId?.fullName ? `Lịch hẹn với ${item.patientId.fullName}` : 'Lịch hẹn đang chờ',
        status: item.status,
        note: [item.departmentId?.name, formatSlotWindow(item.slot, item.scheduleId?.date)].filter(Boolean).join(' • '),
      })),
    ...departmentLabs.map((item) => ({
      key: `pending-staff-lab-${item._id}`,
      type: 'LAB',
      title: item.patientId?.fullName ? `Xét nghiệm của ${item.patientId.fullName}` : 'Xét nghiệm đang chờ',
      status: item.status,
      note: item.orderName || item.testGroup || 'Cần xử lý tiếp theo workflow xét nghiệm.',
    })),
    ...departmentPrescriptions.map((item) => ({
      key: `pending-staff-prescription-${item._id}`,
      type: 'PRESCRIPTION',
      title: item.patientId?.fullName ? `Đơn thuốc của ${item.patientId.fullName}` : 'Đơn thuốc đang chờ',
      status: item.dispensingStatus || item.status,
      note: item.medications?.[0]?.drugName || 'Cần xử lý tiếp theo workflow dược.',
    })),
    ...departmentPayments
      .map((item) => serializeInvoice(item))
      .filter((item) => Number(item.amountOutstanding || 0) > 0)
      .map((item) => ({
        key: `pending-staff-payment-${item._id}`,
        type: 'PAYMENT',
        title: item.invoiceNumber ? `Thu ngân xử lý ${item.invoiceNumber}` : 'Khoản thu còn mở',
        status: item.status,
        note: `Còn thiếu ${Number(item.amountOutstanding || 0).toLocaleString('vi-VN')} đ`,
      })),
  ];

  const notes = [];
  if (selectedStaff.staffType === STAFF_TYPE.CASHIER) {
    notes.push('Lịch sử thanh toán hiện mới suy ra theo khoa/phòng vì DB chưa gắn actor thu ngân trực tiếp vào từng payment.');
  }
  res.json({
    item: {
      staffTypes: availableTypes.map((item) => ({
        value: item,
        label: getStaffCapabilities(item).label,
        count: typeCounts[item] || 0,
      })),
      staff: staffOptions.map((item) => ({
        _id: toIdString(item._id),
        fullName: item.fullName || '',
        staffCode: item.staffCode || '',
        staffType: item.staffType || STAFF_TYPE.DOCTOR,
        departmentName: item.departmentId?.name || '',
        isActive: Boolean(item.isActive),
      })),
      selectedStaffType,
      selectedStaffId: toIdString(selectedStaff._id),
      selectedStaff: {
        ...selectedStaff,
        departmentName: selectedStaff.departmentId?.name || '',
        capabilities,
      },
      summary: {
        schedules: schedules.length,
        appointments: appointments.length,
        encounters: encounters.length,
        records: medicalRecords.length,
        labs: actedLabs.length,
        prescriptions: actedPrescriptions.length,
        auditLogs: auditLogs.length,
        pendingItems: pendingItems.length,
      },
      pendingItems,
      timeline: sortTimelineItems(timeline),
      notes,
    },
  });
});

const adminListDrugInventory = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const query = {
    tenantId,
    deletedAt: null,
  };

  if (req.query?.activeOnly === '1') {
    query.isActive = true;
  }
  if (req.query?.category) {
    query.category = String(req.query.category).trim();
  }
  if (req.query?.keyword) {
    const keyword = String(req.query.keyword).trim();
    query.$or = [
      { drugCode: { $regex: keyword, $options: 'i' } },
      { drugName: { $regex: keyword, $options: 'i' } },
      { ingredient: { $regex: keyword, $options: 'i' } },
      { manufacturer: { $regex: keyword, $options: 'i' } },
    ];
  }

  const items = await DrugInventory.find(query)
    .sort({ category: 1, drugName: 1, createdAt: -1 })
    .lean();

  const totals = items.reduce(
    (acc, item) => {
      acc.totalItems += 1;
      acc.totalQuantity += Number(item.quantity || 0);
      acc.totalPurchaseValue += Number(item.purchasePrice || 0) * Number(item.quantity || 0);
      acc.totalSellingValue += Number(item.sellingPrice || 0) * Number(item.quantity || 0);
      if (Number(item.quantity || 0) <= 10) {
        acc.lowStockCount += 1;
      }
      return acc;
    },
    {
      totalItems: 0,
      totalQuantity: 0,
      totalPurchaseValue: 0,
      totalSellingValue: 0,
      lowStockCount: 0,
    }
  );

  res.json({ items, summary: totals });
});

const adminGetPharmacyRevenue = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const item = await getPharmacyRevenueAnalytics({
    tenantId,
    category: req.query?.category,
    overviewRangeDays: req.query?.overviewRangeDays,
    ordersRangeDays: req.query?.ordersRangeDays,
    topRangeDays: req.query?.topRangeDays,
    topLimit: req.query?.topLimit,
    ordersPage: req.query?.ordersPage,
    ordersPageSize: req.query?.ordersPageSize,
  });

  res.json({ item });
});

const adminGetStats = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const tenantObjectId = asObjectId(tenantId, 'tenantId');

  const [
    totalUsers,
    totalDepartments,
    totalDoctors,
    totalSchedules,
    totalAppointments,
    totalPatients,
    totalEncounters,
    totalRecords,
    totalLabs,
    totalPrescriptions,
    totalPayments,
    paidPayments,
    recentAppointments,
    roleStats,
  ] = await Promise.all([
    User.countDocuments({ tenantId }),
    Department.countDocuments({ tenantId }),
    StaffProfile.countDocuments({ tenantId, staffType: 'DOCTOR', isDeleted: { $ne: true } }),
    Schedule.countDocuments({ tenantId }),
    Appointment.countDocuments({ tenantId }),
    PatientProfile.countDocuments({ tenantId, isDeleted: { $ne: true } }),
    Encounter.countDocuments({ tenantId }),
    MedicalRecord.countDocuments({ tenantId }),
    LabResult.countDocuments({ tenantId }),
    Prescription.countDocuments({ tenantId }),
    Payment.countDocuments({ tenantId }),
    Payment.countDocuments({
      tenantId,
      $or: [
        { status: 'PAID' },
        { status: 'PARTIALLY_PAID' },
        { amountPaid: { $gt: 0 } },
      ],
    }),
    Appointment.find({ tenantId })
      .populate('patientId', 'fullName')
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    User.aggregate([
      { $match: { tenantId: tenantObjectId } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const itemsByRole = roleStats.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  res.json({
    item: {
      totals: {
        users: totalUsers,
        departments: totalDepartments,
        doctors: totalDoctors,
        schedules: totalSchedules,
        appointments: totalAppointments,
        patients: totalPatients,
        encounters: totalEncounters,
        records: totalRecords,
        labs: totalLabs,
        prescriptions: totalPrescriptions,
        payments: totalPayments,
        paidPayments,
      },
      itemsByRole,
      recentAppointments,
    },
  });
});

module.exports = {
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
};
