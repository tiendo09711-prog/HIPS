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

function normalizeStaffType(value) {
  void value;
  return 'DOCTOR';
}

function getStaffAccountPrefix() {
  return 'doctor';
}

function getStaffSeedEmail(username) {
  return `${username}@staff.hips.local`;
}

async function generateStaffAccount(tenantId) {
  const prefix = getStaffAccountPrefix();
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

function buildDoctorStaffFilter(tenantId) {
  return {
    tenantId,
    isDeleted: { $ne: true },
    $or: [
      { staffType: 'DOCTOR' },
      { staffType: { $exists: false } },
      { staffType: null },
    ],
  };
}

function normalizeStaffProfileOutput(item) {
  if (!item) return item;
  return {
    ...item,
    staffType: 'DOCTOR',
  };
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
  const { name, description = '', location = '', phone = '', isActive = true } = req.body || {};
  if (!name) throw new HttpError(400, 'name is required');

  const item = await Department.create({ tenantId, name: String(name).trim(), description, location, phone, isActive });
  res.status(201).json({ item });
});

const adminUpdateDepartment = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;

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
  const items = await StaffProfile.find(buildDoctorStaffFilter(tenantId))
    .populate('departmentId', 'name')
    .populate('userId', 'email username role status')
    .sort({ fullName: 1 })
    .lean();
  res.json({ items: items.map(normalizeStaffProfileOutput) });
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
  } = req.body || {};
  if (!fullName) throw new HttpError(400, 'fullName is required');
  if (!departmentId) throw new HttpError(400, 'departmentId is required');
  const staffType = normalizeStaffType();

  const generatedAccount = await generateStaffAccount(tenantId);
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
    item: normalizeStaffProfileOutput(populatedItem),
    account: generatedAccount,
  });
});

const adminUpdateDoctor = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;
  if (update.dob) update.dob = new Date(update.dob);
  if (Object.prototype.hasOwnProperty.call(update, 'staffType')) {
    update.staffType = normalizeStaffType(update.staffType);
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

  res.json({ item: normalizeStaffProfileOutput(item) });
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
  res.json({ items });
});

const adminCreateSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { staffId, departmentId, date, slots = [], status = 'OPEN' } = req.body || {};
  if (!staffId) throw new HttpError(400, 'staffId is required');
  if (!departmentId) throw new HttpError(400, 'departmentId is required');
  if (!date) throw new HttpError(400, 'date is required (YYYY-MM-DD)');

  const doctor = await StaffProfile.findOne({ _id: staffId, ...buildDoctorStaffFilter(tenantId) }).lean();
  if (!doctor) throw new HttpError(404, 'Doctor not found');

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
  delete update.tenantId;
  if (update.date) update.date = normalizeDateOnly(update.date);
  if (update.staffId) {
    const doctor = await StaffProfile.findOne({ _id: update.staffId, ...buildDoctorStaffFilter(tenantId) }).lean();
    if (!doctor) throw new HttpError(404, 'Doctor not found');
  }
  if (Array.isArray(update.slots)) {
    update.slots = update.slots.map((slot) => ({
      startTime: slot.startTime || '',
      endTime: slot.endTime || '',
      capacity: Number(slot.capacity || 0),
      bookedCount: Number(slot.bookedCount || 0),
    }));
  }

  const item = await Schedule.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'Schedule not found');
  res.json({ item });
});

const adminDeleteSchedule = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const result = await Schedule.deleteOne({ _id: id, tenantId });
  if (!result.deletedCount) throw new HttpError(404, 'Schedule not found');
  res.json({ ok: true });
});

function mapAdminPatientItem(profile) {
  const user = profile?.userId || null;
  return {
    _id: profile?._id,
    patientId: profile?._id,
    userId: user?._id || null,
    account: user?.username || user?.email || '',
    email: user?.email || profile?.email || '',
    patientName: profile?.fullName || '',
    phone: profile?.phone || '',
    status: user?.status || (profile?.isActive ? 'ACTIVE' : 'BLOCKED'),
    lastLoginAt: user?.lastLoginAt || null,
    createdAt: user?.createdAt || profile?.createdAt || null,
  };
}

function mapAdminAppointment(item) {
  return {
    _id: item?._id,
    bookingCode: item?.bookingCode || '',
    status: item?.status || '',
    reason: item?.reason || '',
    date: item?.scheduleId?.date || item?.date || '',
    slot: item?.slot || null,
    createdAt: item?.createdAt || null,
    department: item?.departmentId
      ? {
          _id: item.departmentId._id || item.departmentId,
          name: item.departmentId.name || '',
        }
      : null,
    staff: item?.staffId
      ? {
          _id: item.staffId._id || item.staffId,
          fullName: item.staffId.fullName || '',
        }
      : null,
  };
}

const adminListUsers = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const profiles = await PatientProfile.find({
    tenantId,
    userId: { $ne: null },
    isDeleted: { $ne: true },
  })
    .populate({
      path: 'userId',
      select: 'email username role status lastLoginAt createdAt',
      match: { role: 'PATIENT' },
    })
    .lean();

  const items = profiles
    .filter((profile) => profile.userId)
    .map(mapAdminPatientItem)
    .sort((left, right) => {
      const leftTime = new Date(left.createdAt || 0).getTime();
      const rightTime = new Date(right.createdAt || 0).getTime();
      return rightTime - leftTime;
    });

  res.json({
    totalPatients: items.length,
    items,
  });
});

const adminGetUserDetail = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const patientId = asObjectId(req.params.id, 'patientId');
  const today = new Date().toISOString().slice(0, 10);

  const profile = await PatientProfile.findOne({
    _id: patientId,
    tenantId,
    isDeleted: { $ne: true },
  })
    .populate({
      path: 'userId',
      select: 'email username role status lastLoginAt createdAt',
      match: { role: 'PATIENT' },
    })
    .lean();

  if (!profile || !profile.userId) {
    throw new HttpError(404, 'Patient not found');
  }

  const [appointmentsRaw, payments] = await Promise.all([
    Appointment.find({
      tenantId,
      patientId,
    })
      .populate('departmentId', 'name')
      .populate('staffId', 'fullName')
      .populate('scheduleId', 'date')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    Payment.find({
      tenantId,
      patientId,
    })
      .sort({ paidAt: -1, _id: -1 })
      .lean(),
  ]);

  const appointments = appointmentsRaw.map(mapAdminAppointment);
  const completedAppointments = appointments.filter((item) => item.status === 'DONE');
  const upcomingAppointments = appointments
    .filter((item) => !['DONE', 'CANCELLED'].includes(item.status) && item.date && item.date >= today)
    .sort((left, right) => {
      const leftDate = `${left.date || ''} ${left.slot?.startTime || ''}`;
      const rightDate = `${right.date || ''} ${right.slot?.startTime || ''}`;
      return leftDate.localeCompare(rightDate);
    });

  const totalBookedAppointments = appointments.filter((item) => item.status !== 'CANCELLED').length;
  const totalPaymentAmount = payments.reduce((sum, item) => {
    if (item.status !== 'PAID') return sum;
    return sum + Number(item.amount || 0);
  }, 0);

  res.json({
    item: {
      patient: {
        ...mapAdminPatientItem(profile),
        email: profile.email || profile.userId.email || '',
        gender: profile.gender || '',
        dob: profile.dob || null,
        address: profile.address || '',
        identityNo: profile.identityNo || '',
        emergencyContact: profile.emergencyContact || null,
      },
      stats: {
        completedAppointments: completedAppointments.length,
        upcomingAppointments: upcomingAppointments.length,
        totalBookedAppointments,
        totalPaymentAmount,
        totalPayments: payments.length,
      },
      completedAppointments,
      upcomingAppointments,
    },
  });
});

const adminCreateUser = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { email, username, passwordHash, role = 'PATIENT', status = 'ACTIVE' } = req.body || {};
  if (!email) throw new HttpError(400, 'email is required');
  if (!username) throw new HttpError(400, 'username is required');
  if (!passwordHash) throw new HttpError(400, 'passwordHash is required');

  const exists = await User.findOne({ $or: [{ email: String(email).toLowerCase() }, { username: String(username).trim() }] }).lean();
  if (exists) throw new HttpError(409, 'Email hoặc username đã tồn tại');

  const item = await User.create({
    tenantId,
    email: String(email).toLowerCase().trim(),
    username: String(username).trim(),
    passwordHash: String(passwordHash),
    role,
    status,
  });

  res.status(201).json({ item });
});

const adminUpdateUser = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  const update = { ...req.body };
  delete update.tenantId;
  delete update.createdAt;
  delete update.lastLoginAt;

  if (update.email) update.email = String(update.email).toLowerCase().trim();
  if (update.username) update.username = String(update.username).trim();

  const item = await User.findOneAndUpdate({ _id: id, tenantId }, { $set: update }, { new: true }).lean();
  if (!item) throw new HttpError(404, 'User not found');
  res.json({ item });
});

const adminDeleteUser = asyncHandler(async (req, res) => {
  const tenantId = mustTenant(req);
  const { id } = req.params;
  if (String(id) === String(req.user?.sub)) {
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
    StaffProfile.countDocuments(buildDoctorStaffFilter(tenantId)),
    Schedule.countDocuments({ tenantId }),
    Appointment.countDocuments({ tenantId }),
    PatientProfile.countDocuments({ tenantId, isDeleted: { $ne: true } }),
    Encounter.countDocuments({ tenantId }),
    MedicalRecord.countDocuments({ tenantId }),
    LabResult.countDocuments({ tenantId }),
    Prescription.countDocuments({ tenantId }),
    Payment.countDocuments({ tenantId }),
    Payment.countDocuments({ tenantId, status: 'PAID' }),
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
  adminGetUserDetail,
  adminCreateUser,
  adminUpdateUser,
  adminDeleteUser,
  adminGetStats,
  adminGetSettings,
  adminUpdateSettings,
};
