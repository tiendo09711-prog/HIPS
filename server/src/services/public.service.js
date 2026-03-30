const mongoose = require("mongoose");
const { HttpError } = require("../utils/httpError");

const { Department } = require("../models/Department");
const { NewsPost } = require("../models/NewsPost");
const { StaffProfile } = require("../models/StaffProfile");
const { Schedule } = require("../models/Schedule");
const { Appointment } = require("../models/Appointment");
const { PatientProfile } = require("../models/PatientProfile");
const { makeBookingCode } = require("../utils/bookingCode");

function pickTenantId(req) {
    return (
        req.query.tenantId ||
        req.headers["x-tenant-id"] ||
        process.env.DEFAULT_TENANT_ID ||
        ""
    );
}

function ensureTenant(req) {
    const tenantId = pickTenantId(req);
    if (!tenantId) {
        throw new HttpError(
            400,
            "tenantId missing (query tenantId, header x-tenant-id, or env DEFAULT_TENANT_ID)"
        );
    }
    return tenantId;
}

function notDeletedFilter() {
    return { isDeleted: { $ne: true } };
}

function isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function buildDoctorStaffFilter(tenantId) {
    return {
        tenantId,
        isActive: true,
        ...notDeletedFilter(),
        $or: [
            { staffType: "DOCTOR" },
            { staffType: { $exists: false } },
            { staffType: null },
        ],
    };
}

// NEWS
async function getNewsList(req) {
    const tenantId = ensureTenant(req);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const q = String(req.query.q || "").trim();
    const skip = (page - 1) * limit;

    const filter = {
        tenantId,
        status: "PUBLISHED",
        ...notDeletedFilter(),
    };

    if (q) {
        const keywordRegex = new RegExp(q, "i");
        filter.$or = [
            { title: keywordRegex },
            { contentHtml: keywordRegex },
            { tags: keywordRegex },
        ];
    }

    const [items, total] = await Promise.all([
        NewsPost.find(filter)
            .sort({ publishedAt: -1, _id: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        NewsPost.countDocuments(filter),
    ]);

    return {
        items,
        pagination: {
            page,
            limit,
            totalItems: total,
            totalPages: Math.max(Math.ceil(total / limit), 1),
        },
    };
}

async function getNewsDetail(req) {
    const tenantId = ensureTenant(req);
    const { slug } = req.params;

    const item = await NewsPost.findOne({
        tenantId,
        slug,
        status: "PUBLISHED",
        ...notDeletedFilter(),
    }).lean();

    if (!item) throw new HttpError(404, "News not found");
    return item;
}

// DEPARTMENTS
async function getDepartmentList(req) {
    const tenantId = ensureTenant(req);

    const items = await Department.find({
        tenantId,
        isActive: true,
        ...notDeletedFilter(),
    })
        .sort({ name: 1 })
        .lean();

    return { items };
}

async function getDepartmentDetail(req) {
    const tenantId = ensureTenant(req);
    const { id } = req.params;

    if (!isValidObjectId(id)) throw new HttpError(400, "Invalid department id");

    const department = await Department.findOne({
        _id: id,
        tenantId,
        ...notDeletedFilter(),
    }).lean();

    if (!department) throw new HttpError(404, "Department not found");

    const doctors = await StaffProfile.find({
        ...buildDoctorStaffFilter(tenantId),
        departmentId: department._id,
    })
        .sort({ fullName: 1 })
        .lean();

    return { department, doctors };
}

// DOCTORS
async function getDoctorList(req) {
    const tenantId = ensureTenant(req);
    const { departmentId = "", q = "" } = req.query;

    const filter = buildDoctorStaffFilter(tenantId);

    if (departmentId) {
        if (!isValidObjectId(departmentId)) {
            throw new HttpError(400, "Invalid departmentId");
        }
        filter.departmentId = departmentId;
    }

    if (q) {
        filter.fullName = { $regex: String(q).trim(), $options: "i" };
    }

    const items = await StaffProfile.find(filter)
        .populate("departmentId", "name")
        .sort({ fullName: 1 })
        .lean();

    return {
        items: items.map((doc) => ({
            ...doc,
            department: doc.departmentId
                ? {
                    _id: doc.departmentId._id,
                    name: doc.departmentId.name,
                }
                : null,
            departmentId: doc.departmentId?._id || doc.departmentId,
        })),
    };
}

async function getDoctorDetail(req) {
    const tenantId = ensureTenant(req);
    const { id } = req.params;

    if (!isValidObjectId(id)) throw new HttpError(400, "Invalid doctor id");

    const item = await StaffProfile.findOne({
        _id: id,
        ...buildDoctorStaffFilter(tenantId),
    })
        .populate("departmentId", "name")
        .lean();

    if (!item) throw new HttpError(404, "Doctor not found");

    return {
        ...item,
        department: item.departmentId
            ? {
                _id: item.departmentId._id,
                name: item.departmentId.name,
            }
            : null,
        departmentId: item.departmentId?._id || item.departmentId,
    };
}

// SCHEDULES
async function getScheduleList(req) {
    const tenantId = ensureTenant(req);
    const { date = "", departmentId = "", staffId = "" } = req.query;
    const validStaffItems = await StaffProfile.find(buildDoctorStaffFilter(tenantId))
        .select("_id fullName")
        .lean();
    const validStaffIds = validStaffItems.map((item) => String(item._id));

    const filter = {
        tenantId,
        status: "OPEN",
        ...notDeletedFilter(),
    };

    if (date) filter.date = date;

    if (departmentId) {
        if (!isValidObjectId(departmentId)) {
            throw new HttpError(400, "Invalid departmentId");
        }
        filter.departmentId = departmentId;
    }

    if (staffId) {
        if (!isValidObjectId(staffId)) {
            throw new HttpError(400, "Invalid staffId");
        }
        filter.staffId = staffId;
    }

    const items = await Schedule.find(filter)
        .populate("departmentId", "name")
        .populate("staffId", "fullName")
        .sort({ date: 1, createdAt: 1 })
        .lean();

    return {
        items: items
            .filter((item) => validStaffIds.includes(String(item.staffId?._id || item.staffId || "")))
            .map((item) => ({
            ...item,
            department: item.departmentId
                ? {
                    _id: item.departmentId._id,
                    name: item.departmentId.name,
                }
                : null,
            staff: item.staffId
                ? {
                    _id: item.staffId._id,
                    fullName: item.staffId.fullName,
                }
                : null,
            departmentId: item.departmentId?._id || item.departmentId,
            staffId: item.staffId?._id || item.staffId,
        })),
    };
}

// APPOINTMENTS
async function createPublicAppointment(req) {
    const tenantId = ensureTenant(req);
    const { patient, scheduleId, departmentId, staffId, slot, reason } = req.body || {};

    if (!patient?.fullName || !patient?.phone) {
        throw new HttpError(400, "patient.fullName & patient.phone are required");
    }

    if (!scheduleId || !isValidObjectId(scheduleId)) {
        throw new HttpError(400, "scheduleId invalid");
    }

    if (!slot?.startTime || !slot?.endTime) {
        throw new HttpError(400, "slot.startTime & slot.endTime are required");
    }

    const schedule = await Schedule.findOne({
        _id: scheduleId,
        tenantId,
        status: "OPEN",
        ...notDeletedFilter(),
    });

    if (!schedule) throw new HttpError(404, "Schedule not found");

    const assignedDoctor = await StaffProfile.findOne({
        _id: schedule.staffId,
        ...buildDoctorStaffFilter(tenantId),
    }).lean();
    if (!assignedDoctor) throw new HttpError(404, "Doctor not found for selected schedule");

    const slotIndex = (schedule.slots || []).findIndex(
        (s) => s.startTime === slot.startTime && s.endTime === slot.endTime
    );

    if (slotIndex < 0) throw new HttpError(400, "Slot not found");

    const selectedSlot = schedule.slots[slotIndex];
    const remain = (selectedSlot.capacity || 0) - (selectedSlot.bookedCount || 0);

    if (remain <= 0) throw new HttpError(409, "Slot is full");

    const normalizedPhone = String(patient.phone).trim();

    let patientDoc = await PatientProfile.findOne({
        tenantId,
        phone: normalizedPhone,
        ...notDeletedFilter(),
    });

    if (!patientDoc) {
        patientDoc = await PatientProfile.create({
            tenantId,
            fullName: String(patient.fullName).trim(),
            phone: normalizedPhone,
            email: patient.email ? String(patient.email).trim() : "",
            isActive: true,
        });
    }

    let bookingCode = makeBookingCode("BK");
    for (let i = 0; i < 3; i += 1) {
        const exists = await Appointment.findOne({ tenantId, bookingCode }).lean();
        if (!exists) break;
        bookingCode = makeBookingCode("BK");
    }

    const appointment = await Appointment.create({
        tenantId,
        patientId: patientDoc._id,
        departmentId: departmentId || schedule.departmentId,
        staffId: staffId || schedule.staffId,
        scheduleId: schedule._id,
        slot: {
            startTime: slot.startTime,
            endTime: slot.endTime,
        },
        reason: reason ? String(reason).trim() : "",
        status: "PENDING",
        bookingCode,
    });

    await Schedule.updateOne(
        { _id: schedule._id, tenantId, status: "OPEN" },
        { $inc: { "slots.$[elem].bookedCount": 1 } },
        {
            arrayFilters: [
                {
                    "elem.startTime": slot.startTime,
                    "elem.endTime": slot.endTime,
                },
            ],
        }
    );

    return {
        bookingCode: appointment.bookingCode,
        item: {
            _id: appointment._id,
            bookingCode: appointment.bookingCode,
            status: appointment.status,
            slot: appointment.slot,
            date: schedule.date,
        },
    };
}

async function getAppointmentDetail(req) {
    const tenantId = ensureTenant(req);
    const { bookingCode } = req.params;

    let item = await Appointment.findOne({ tenantId, bookingCode }).lean();

    if (!item && isValidObjectId(bookingCode)) {
        item = await Appointment.findOne({ tenantId, _id: bookingCode }).lean();
    }

    if (!item) throw new HttpError(404, "Appointment not found");

    const schedule = item.scheduleId
        ? await Schedule.findById(item.scheduleId).select("date").lean()
        : null;

    return {
        ...item,
        date: schedule?.date || "",
    };
}

module.exports = {
    getNewsList,
    getNewsDetail,
    getDepartmentList,
    getDepartmentDetail,
    getDoctorList,
    getDoctorDetail,
    getScheduleList,
    createPublicAppointment,
    getAppointmentDetail,
};
