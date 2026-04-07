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
const { createAppointmentScheduleChangedNotifications } = require('../services/notification.service');
const { normalizeStaffType, STAFF_TYPE } = require('../utils/staffCapabilities');
const { decorateScheduleWithRuntime, getEffectiveScheduleStatus } = require('../utils/scheduleRuntime');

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
  if (staffType === STAFF_TYPE.TECH) return 'tech';
  if (staffType === STAFF_TYPE.PHARMACIST) return 'pharm';
  if (staffType === STAFF_TYPE.CASHIER) return 'cashier';
  return 'doctor';
}

function getStaffCodePrefix(staffType) {
  if (staffType === STAFF_TYPE.NURSE) return 'NE';
  if (staffType === STAFF_TYPE.TECH) return 'TE';
  if (staffType === STAFF_TYPE.PHARMACIST) return 'PH';
  if (staffType === STAFF_TYPE.CASHIER) return 'CS';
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

  const profile = await StaffProfile.findOne({ _id: id, tenantId }).lean();
  if (!profile) throw new HttpError(404, 'Staff profile not found');

  const result = await StaffProfile.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, 'Staff profile not found');

  if (profile.userId) {
    await User.deleteOne({ _id: profile.userId, tenantId });
  }

  res.json({ ok: true });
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
        .populate('patientId', 'fullName')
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

  const normalizedSlots = Array.isArray(slots)
    ? slots.map((slot) => ({
        startTime: slot.startTime || '',
        endTime: slot.endTime || '',
        capacity: Number(slot.capacity || 0),
        bookedCount: Number(slot.bookedCount || 0),
      }))
    : [];

  const item = await Schedule.create({ tenantId, staffId, departmentId, date: normalizeDateOnly(date), slots: normalizedSlots, status });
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
    update.slots = update.slots.map((slot) => ({
      startTime: slot.startTime || '',
      endTime: slot.endTime || '',
      capacity: Number(slot.capacity || 0),
      bookedCount: Number(slot.bookedCount || 0),
    }));
  }

  const previous = await Schedule.findOne({ _id: id, tenantId }).lean();
  if (!previous) throw new HttpError(404, 'Schedule not found');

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
  const result = await User.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, 'User not found');
  res.json({ ok: true });
});

const adminGetSettings = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const item = await Tenant.findById(tenantId).lean();
  if (!item) throw new HttpError(404, 'Tenant not found');
  res.json({ item });
});

const adminUpdateSettings = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const allowed = ['code', 'name', 'address', 'phone', 'isActive'];
  const update = {};
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
      update[key] = req.body[key];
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
  adminGetStats,
  adminGetSettings,
  adminUpdateSettings,
};
