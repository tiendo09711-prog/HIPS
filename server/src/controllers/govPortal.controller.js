const mongoose = require("mongoose");
const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");
const { AuditLog } = require("../models/AuditLog");
const { EpidemicSignal } = require("../models/EpidemicSignal");
const { ExternalIdMap } = require("../models/ExternalIdMap");
const { ReportSnapshot } = require("../models/ReportSnapshot");
const { SyncLog } = require("../models/SyncLog");

function toObjectId(value) {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;

  const raw = String(value).trim();
  if (mongoose.Types.ObjectId.isValid(raw)) {
    return new mongoose.Types.ObjectId(raw);
  }

  return null;
}

function getTenantFilter(req) {
  const tenantId = req.user?.tenantId || req.query?.tenantId;
  const objectId = toObjectId(tenantId);
  return objectId ? { tenantId: objectId } : {};
}

function parseDateRange(query = {}) {
  const filter = {};

  if (query.from) {
    const from = new Date(query.from);
    if (Number.isNaN(from.getTime())) {
      throw new HttpError(400, "Invalid from date");
    }
    filter.$gte = from;
  }

  if (query.to) {
    const to = new Date(query.to);
    if (Number.isNaN(to.getTime())) {
      throw new HttpError(400, "Invalid to date");
    }
    filter.$lte = to;
  }

  return Object.keys(filter).length ? filter : null;
}

function formatPeriod(period) {
  if (!period) return "-";

  const from = period.from ? new Date(period.from).toISOString().slice(0, 10) : "";
  const to = period.to ? new Date(period.to).toISOString().slice(0, 10) : "";

  if (!from && !to) return "-";
  return `${from} -> ${to}`;
}

function setObjectIdOrStringFilter(query, key, value) {
  const raw = String(value || "").trim();
  if (!raw) return;

  const objectId = toObjectId(raw);
  query[key] = objectId || raw;
}

function escapeCsvValue(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsv(rows = []) {
  return rows.map((row) => row.map(escapeCsvValue).join(",")).join("\n");
}

const getGovDashboard = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);

  const [
    appointments,
    finishedEncounters,
    medicalRecords,
    labResults,
    prescriptions,
    reportSnapshots,
    latestReports,
    latestSignals,
    latestSyncLogs,
  ] = await Promise.all([
    db.collection("appointments").countDocuments(tenantFilter),
    db.collection("encounters").countDocuments({
      ...tenantFilter,
      status: "FINISHED",
    }),
    db.collection("medicalRecords").countDocuments(tenantFilter),
    db.collection("labResults").countDocuments(tenantFilter),
    db.collection("prescriptions").countDocuments(tenantFilter),
    ReportSnapshot.countDocuments(tenantFilter),
    ReportSnapshot.find(tenantFilter).sort({ generatedAt: -1, _id: -1 }).limit(5).lean(),
    EpidemicSignal.find(tenantFilter).sort({ date: -1, _id: -1 }).limit(5).lean(),
    SyncLog.find(tenantFilter).sort({ createdAt: -1, _id: -1 }).limit(5).lean(),
  ]);

  res.json({
    item: {
      totals: {
        appointments,
        finishedEncounters,
        medicalRecords,
        labResults,
        prescriptions,
        reportSnapshots,
      },
      latestReports: latestReports.map((item) => ({
        ...item,
        periodText: formatPeriod(item.period),
      })),
      latestSignals,
      latestSyncLogs,
    },
  });
});

const getGovReports = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);
  const query = { ...tenantFilter };

  if (req.query?.reportType) {
    query.reportType = String(req.query.reportType).trim();
  }

  const periodDate = parseDateRange(req.query);
  if (periodDate) {
    if (periodDate.$gte) {
      query["period.from"] = { ...(query["period.from"] || {}), $gte: periodDate.$gte };
    }
    if (periodDate.$lte) {
      query["period.to"] = { ...(query["period.to"] || {}), $lte: periodDate.$lte };
    }
  }

  const items = await ReportSnapshot.find(query).sort({ generatedAt: -1, _id: -1 }).lean();

  const summary = items.reduce(
    (acc, item) => {
      acc.count += 1;
      acc.totalVisits += Number(item.metrics?.totalVisits || 0);
      acc.totalAdmissions += Number(item.metrics?.admissions || 0);
      acc.totalRevenue += Number(item.metrics?.revenue || 0);
      return acc;
    },
    {
      count: 0,
      totalVisits: 0,
      totalAdmissions: 0,
      totalRevenue: 0,
    }
  );

  res.json({ items, summary });
});

const getGovEpidemicSignals = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);
  const query = { ...tenantFilter };

  if (req.query?.syndromeCode) {
    query.syndromeCode = String(req.query.syndromeCode).trim();
  }

  const dateFilter = parseDateRange(req.query);
  if (dateFilter) {
    query.date = dateFilter;
  }

  const items = await EpidemicSignal.find(query).sort({ date: -1, _id: -1 }).lean();

  const grouped = {};
  let totalCases = 0;

  for (const item of items) {
    const code = item.syndromeCode || "UNKNOWN";
    const count = Number(item.count || 0);

    grouped[code] = (grouped[code] || 0) + count;
    totalCases += count;
  }

  const topSyndrome =
    Object.entries(grouped).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";

  res.json({
    items,
    summary: {
      count: items.length,
      totalCases,
      topSyndrome,
    },
  });
});

const getGovExportSummary = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);

  const [appointments, encounters, labs, payments, externalMappings] = await Promise.all([
    db.collection("appointments").countDocuments(tenantFilter),
    db.collection("encounters").countDocuments(tenantFilter),
    db.collection("labResults").countDocuments(tenantFilter),
    db.collection("payments").countDocuments(tenantFilter),
    ExternalIdMap.find(tenantFilter).sort({ _id: -1 }).limit(10).lean(),
  ]);

  res.json({
    item: {
      totals: {
        appointments,
        encounters,
        labs,
        payments,
      },
      exports: [
        {
          key: "appointments",
          fileName: "gov_appointments.csv",
          description: "Danh sách lịch hẹn toàn viện",
          count: appointments,
          status: "READY",
        },
        {
          key: "encounters",
          fileName: "gov_encounters.csv",
          description: "Danh sách lượt khám hoàn tất",
          count: encounters,
          status: "READY",
        },
        {
          key: "labs",
          fileName: "gov_labs.csv",
          description: "Kết quả xét nghiệm cần gửi tổng hợp",
          count: labs,
          status: "READY",
        },
        {
          key: "payments",
          fileName: "gov_payments.csv",
          description: "Tổng hợp thanh toán phục vụ báo cáo",
          count: payments,
          status: "READY",
        },
      ],
      externalMappings,
    },
  });
});

const getGovAuditLogs = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);
  const limit = Math.max(1, Math.min(Number(req.query?.limit || 20), 100));
  const auditQuery = { ...tenantFilter };

  if (req.query?.entity) {
    auditQuery.entity = String(req.query.entity).trim().toUpperCase();
  }
  if (req.query?.action) {
    auditQuery.action = String(req.query.action).trim().toUpperCase();
  }

  setObjectIdOrStringFilter(auditQuery, "entityId", req.query?.entityId);
  setObjectIdOrStringFilter(auditQuery, "patientId", req.query?.patientId);
  setObjectIdOrStringFilter(auditQuery, "encounterId", req.query?.encounterId);
  setObjectIdOrStringFilter(auditQuery, "appointmentId", req.query?.appointmentId);

  const [auditLogs, syncLogs] = await Promise.all([
    AuditLog.find(auditQuery).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
    SyncLog.find(tenantFilter).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
  ]);

  res.json({
    item: {
      auditLogs,
      syncLogs,
    },
  });
});

const getGovExportDataset = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);
  const dataset = String(req.params?.dataset || "").trim().toLowerCase();

  let fileName = "";
  let rows = [];

  if (dataset === "appointments") {
    const items = await db.collection("appointments").find(tenantFilter).sort({ createdAt: -1, _id: -1 }).toArray();
    fileName = "gov_appointments.csv";
    rows = [
      ["bookingCode", "status", "patientId", "departmentId", "staffId", "scheduleId", "startTime", "endTime", "createdAt"],
      ...items.map((item) => [
        item.bookingCode || "",
        item.status || "",
        item.patientId || "",
        item.departmentId || "",
        item.staffId || "",
        item.scheduleId || "",
        item.slot?.startTime || "",
        item.slot?.endTime || "",
        item.createdAt || "",
      ]),
    ];
  } else if (dataset === "encounters") {
    const items = await db.collection("encounters").find(tenantFilter).sort({ encounterAt: -1, _id: -1 }).toArray();
    fileName = "gov_encounters.csv";
    rows = [
      ["appointmentId", "patientId", "staffId", "departmentId", "status", "encounterAt"],
      ...items.map((item) => [
        item.appointmentId || "",
        item.patientId || "",
        item.staffId || "",
        item.departmentId || "",
        item.status || "",
        item.encounterAt || "",
      ]),
    ];
  } else if (dataset === "labs") {
    const items = await db.collection("labResults").find(tenantFilter).sort({ orderedAt: -1, _id: -1 }).toArray();
    fileName = "gov_labs.csv";
    rows = [
      ["appointmentId", "patientId", "orderName", "testGroup", "status", "resultAt"],
      ...items.map((item) => [
        item.appointmentId || "",
        item.patientId || "",
        item.orderName || "",
        item.testGroup || "",
        item.status || "",
        item.resultAt || item.verifiedAt || item.finalizedAt || "",
      ]),
    ];
  } else if (dataset === "payments") {
    const items = await db.collection("payments").find(tenantFilter).sort({ updatedAt: -1, _id: -1 }).toArray();
    fileName = "gov_payments.csv";
    rows = [
      ["invoiceNumber", "patientId", "appointmentId", "status", "amountPaid", "amountOutstanding", "updatedAt"],
      ...items.map((item) => [
        item.invoiceNumber || "",
        item.patientId || "",
        item.appointmentId || "",
        item.status || "",
        item.amountPaid || 0,
        item.amountOutstanding || 0,
        item.updatedAt || "",
      ]),
    ];
  } else {
    throw new HttpError(404, "Unsupported export dataset");
  }

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  res.send(toCsv(rows));
});

module.exports = {
  getGovDashboard,
  getGovReports,
  getGovEpidemicSignals,
  getGovExportSummary,
  getGovAuditLogs,
  getGovExportDataset,
};
