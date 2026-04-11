const mongoose = require("mongoose");
const crypto = require("crypto");
const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");
const { AuditLog } = require("../models/AuditLog");
const { EpidemicSignal } = require("../models/EpidemicSignal");
const { ExternalIdMap } = require("../models/ExternalIdMap");
const { ReportSnapshot } = require("../models/ReportSnapshot");
const { SyncLog } = require("../models/SyncLog");

const EXPORT_DATASETS = {
  appointments: {
    entity: "APPOINTMENT",
    fileName: "gov_appointments.csv",
    description: "Danh sách lịch hẹn toàn viện",
  },
  encounters: {
    entity: "ENCOUNTER",
    fileName: "gov_encounters.csv",
    description: "Danh sách lượt khám hoàn tất",
  },
  labs: {
    entity: "LAB_RESULT",
    fileName: "gov_labs.csv",
    description: "Kết quả xét nghiệm cần gửi tổng hợp",
  },
  payments: {
    entity: "PAYMENT",
    fileName: "gov_payments.csv",
    description: "Tổng hợp thanh toán phục vụ báo cáo",
  },
};

const REPORT_TYPES = new Set(["DAILY_OPD", "MONTHLY_SUMMARY", "EPIDEMIC"]);
const REPORT_STATUSES = new Set(["DRAFT", "FINAL"]);

function toObjectId(value) {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;

  const raw = String(value).trim();
  if (mongoose.Types.ObjectId.isValid(raw)) {
    return new mongoose.Types.ObjectId(raw);
  }

  return null;
}

function mustTenantObjectId(req) {
  const tenantId = req.user?.tenantId || req.query?.tenantId;
  const objectId = toObjectId(tenantId);
  if (!objectId) {
    throw new HttpError(400, "Missing tenantId");
  }
  return objectId;
}

function getTenantFilter(req) {
  return { tenantId: mustTenantObjectId(req) };
}

function parseDateOnly(value, label) {
  const raw = String(value || "").trim();
  if (!raw) return "";

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `Invalid ${label}`);
  }

  return date.toISOString().slice(0, 10);
}

function parseDateBounds(fromValue, toValue) {
  const hasFrom = fromValue !== undefined && fromValue !== null && String(fromValue).trim() !== "";
  const hasTo = toValue !== undefined && toValue !== null && String(toValue).trim() !== "";

  if (!hasFrom && !hasTo) return null;

  const fromText = hasFrom ? parseDateOnly(fromValue, "from date") : "";
  const toText = hasTo ? parseDateOnly(toValue, "to date") : "";
  const fromDate = fromText ? new Date(`${fromText}T00:00:00.000Z`) : null;
  const toDate = toText ? new Date(`${toText}T23:59:59.999Z`) : null;

  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    throw new HttpError(400, "from date must be before or equal to to date");
  }

  return {
    fromText,
    toText,
    fromDate,
    toDate,
  };
}

function buildDateRangeMatch(field, bounds) {
  if (!bounds) return {};

  const range = {};
  if (bounds.fromDate) range.$gte = bounds.fromDate;
  if (bounds.toDate) range.$lte = bounds.toDate;

  return Object.keys(range).length ? { [field]: range } : {};
}

function formatPeriod(period) {
  if (!period) return "-";

  const from = period.from ? String(period.from).slice(0, 10) : "";
  const to = period.to ? String(period.to).slice(0, 10) : "";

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

function normalizeReportType(value) {
  return String(value || "").trim().toUpperCase();
}

function inferPeriodType(fromText, toText) {
  if (fromText && toText && fromText === toText) return "DAILY";
  if (fromText && toText && fromText.slice(0, 7) === toText.slice(0, 7)) return "MONTHLY";
  return "RANGE";
}

function deriveAlertLevel(count) {
  const total = Number(count || 0);
  if (total >= 20) return "HIGH";
  if (total >= 10) return "MEDIUM";
  if (total > 0) return "LOW";
  return "NONE";
}

function generateRequestId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

async function collectReportMetrics(db, tenantFilter, bounds, reportType) {
  const appointmentMatch = { ...tenantFilter, ...buildDateRangeMatch("createdAt", bounds) };
  const encounterMatch = {
    ...tenantFilter,
    status: "FINISHED",
    ...buildDateRangeMatch("encounterAt", bounds),
  };
  const labMatch = { ...tenantFilter, ...buildDateRangeMatch("orderedAt", bounds) };
  const prescriptionMatch = { ...tenantFilter, ...buildDateRangeMatch("createdAt", bounds) };
  const paymentMatch = { ...tenantFilter, ...buildDateRangeMatch("updatedAt", bounds) };
  const epidemicMatch = { ...tenantFilter, ...buildDateRangeMatch("date", bounds) };

  const [totalVisits, admissions, labResults, prescriptions, revenueAgg, epidemicSignals] = await Promise.all([
    db.collection("appointments").countDocuments(appointmentMatch),
    db.collection("encounters").countDocuments(encounterMatch),
    db.collection("labResults").countDocuments(labMatch),
    db.collection("prescriptions").countDocuments(prescriptionMatch),
    db
      .collection("payments")
      .aggregate([
        { $match: paymentMatch },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: { $ifNull: ["$amountPaid", 0] } },
            invoiceCount: { $sum: 1 },
          },
        },
      ])
      .toArray(),
    db
      .collection("epidemicSignals")
      .find(epidemicMatch)
      .project({ syndromeCode: 1, count: 1 })
      .toArray(),
  ]);

  const groupedSignals = epidemicSignals.reduce((acc, item) => {
    const code = String(item?.syndromeCode || "UNKNOWN").trim() || "UNKNOWN";
    acc[code] = (acc[code] || 0) + Number(item?.count || 0);
    return acc;
  }, {});

  const topSyndrome = Object.entries(groupedSignals).sort((left, right) => right[1] - left[1])[0]?.[0] || "-";
  const totalSignalCases = Object.values(groupedSignals).reduce((sum, value) => sum + Number(value || 0), 0);
  const revenue = Number(revenueAgg[0]?.totalRevenue || 0);
  const invoiceCount = Number(revenueAgg[0]?.invoiceCount || 0);

  return {
    reportType,
    totalVisits,
    admissions,
    revenue,
    labResults,
    prescriptions,
    invoiceCount,
    epidemicSignalCount: epidemicSignals.length,
    epidemicCaseCount: totalSignalCases,
    topSyndrome,
  };
}

async function buildExportDataset(db, tenantFilter, dataset) {
  const normalizedDataset = String(dataset || "").trim().toLowerCase();
  const config = EXPORT_DATASETS[normalizedDataset];
  if (!config) {
    throw new HttpError(404, "Unsupported export dataset");
  }

  let rows = [];
  let count = 0;

  if (normalizedDataset === "appointments") {
    const items = await db.collection("appointments").find(tenantFilter).sort({ createdAt: -1, _id: -1 }).toArray();
    count = items.length;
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
  } else if (normalizedDataset === "encounters") {
    const items = await db.collection("encounters").find(tenantFilter).sort({ encounterAt: -1, _id: -1 }).toArray();
    count = items.length;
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
  } else if (normalizedDataset === "labs") {
    const items = await db.collection("labResults").find(tenantFilter).sort({ orderedAt: -1, _id: -1 }).toArray();
    count = items.length;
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
  } else if (normalizedDataset === "payments") {
    const items = await db.collection("payments").find(tenantFilter).sort({ updatedAt: -1, _id: -1 }).toArray();
    count = items.length;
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
  }

  return {
    dataset: normalizedDataset,
    entity: config.entity,
    fileName: config.fileName,
    description: config.description,
    count,
    rows,
  };
}

async function createExportSyncLog({
  tenantId,
  dataset,
  entity,
  count,
  fileName,
  actorUserId,
  retryCount = 0,
  sourceLogId = null,
}) {
  const startedAt = new Date();
  const requestId = generateRequestId("sync");
  const status = count > 0 ? "SUCCESS" : "FAILED";
  const finishedAt = new Date();
  const errorMessage = count > 0 ? "" : "Khong co du lieu de gui lien thong cho dataset nay.";
  const message =
    count > 0
      ? `Da tao goi lien thong ${dataset} voi ${count} ban ghi.`
      : `Gui lien thong ${dataset} that bai do khong co ban ghi.`;

  const item = await SyncLog.create({
    tenantId,
    type: retryCount > 0 ? "EXPORT_RETRY" : "EXPORT_SEND",
    dataset,
    entity,
    entityId: sourceLogId,
    status,
    direction: "OUTBOUND",
    requestId,
    message,
    errorMessage,
    retryCount,
    startedAt,
    finishedAt,
    payload: {
      fileName,
      recordCount: count,
      sourceLogId,
      actorUserId,
    },
    createdAt: finishedAt,
    actorUserId,
  });

  return item.toObject();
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
      latestSignals: latestSignals.map((item) => ({
        ...item,
        alertLevel: item.alertLevel || deriveAlertLevel(item.count),
      })),
      latestSyncLogs,
    },
  });
});

const getGovReports = asyncHandler(async (req, res) => {
  const tenantFilter = getTenantFilter(req);
  const query = { ...tenantFilter };

  if (req.query?.reportType) {
    query.reportType = normalizeReportType(req.query.reportType);
  }
  if (req.query?.status) {
    query.status = String(req.query.status).trim().toUpperCase();
  }

  const fromText = req.query?.from ? parseDateOnly(req.query.from, "from date") : "";
  const toText = req.query?.to ? parseDateOnly(req.query.to, "to date") : "";

  if (fromText) {
    query["period.from"] = { ...(query["period.from"] || {}), $gte: fromText };
  }
  if (toText) {
    query["period.to"] = { ...(query["period.to"] || {}), $lte: toText };
  }

  const items = await ReportSnapshot.find(query).sort({ generatedAt: -1, _id: -1 }).lean();

  const summary = items.reduce(
    (acc, item) => {
      acc.count += 1;
      acc.totalVisits += Number(item.metrics?.totalVisits || 0);
      acc.totalAdmissions += Number(item.metrics?.admissions || 0);
      acc.totalRevenue += Number(item.metrics?.revenue || 0);
      if (String(item.status || "").toUpperCase() === "FINAL") {
        acc.finalCount += 1;
      }
      if (String(item.status || "").toUpperCase() === "DRAFT") {
        acc.draftCount += 1;
      }
      return acc;
    },
    {
      count: 0,
      totalVisits: 0,
      totalAdmissions: 0,
      totalRevenue: 0,
      finalCount: 0,
      draftCount: 0,
    }
  );

  res.json({ items, summary });
});

const createGovReportSnapshot = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantId = mustTenantObjectId(req);
  const reportType = normalizeReportType(req.body?.reportType || "MONTHLY_SUMMARY");
  if (!REPORT_TYPES.has(reportType)) {
    throw new HttpError(400, "Unsupported reportType");
  }
  const bounds = parseDateBounds(req.body?.from, req.body?.to);

  if (!bounds?.fromText || !bounds?.toText) {
    throw new HttpError(400, "from and to are required");
  }

  const status = String(req.body?.status || "FINAL").trim().toUpperCase() || "FINAL";
  if (!REPORT_STATUSES.has(status)) {
    throw new HttpError(400, "Unsupported report status");
  }
  const periodType = String(req.body?.periodType || "").trim().toUpperCase() || inferPeriodType(bounds.fromText, bounds.toText);
  const notes = String(req.body?.notes || "").trim();
  const metrics = await collectReportMetrics(db, { tenantId }, bounds, reportType);

  const item = await ReportSnapshot.create({
    tenantId,
    reportType,
    periodType,
    status,
    period: {
      from: bounds.fromText,
      to: bounds.toText,
    },
    metrics,
    notes,
    generatedAt: new Date(),
    generatedBy: toObjectId(req.user?.id),
  });

  res.status(201).json({ item });
});

const getGovEpidemicSignals = asyncHandler(async (req, res) => {
  const tenantFilter = getTenantFilter(req);
  const query = { ...tenantFilter };

  if (req.query?.syndromeCode) {
    query.syndromeCode = String(req.query.syndromeCode).trim();
  }

  const dateBounds = parseDateBounds(req.query?.from, req.query?.to);
  if (dateBounds) {
    Object.assign(query, buildDateRangeMatch("date", dateBounds));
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

  const topSyndrome = Object.entries(grouped).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";

  res.json({
    items: items.map((item) => ({
      ...item,
      alertLevel: item.alertLevel || deriveAlertLevel(item.count),
    })),
    summary: {
      count: items.length,
      totalCases,
      topSyndrome,
      highAlerts: items.filter((item) => deriveAlertLevel(item.count) === "HIGH").length,
    },
  });
});

const getGovExportSummary = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);
  const datasetKeys = Object.keys(EXPORT_DATASETS);

  const [appointments, encounters, labs, payments, externalMappings, latestSyncLogs] = await Promise.all([
    db.collection("appointments").countDocuments(tenantFilter),
    db.collection("encounters").countDocuments(tenantFilter),
    db.collection("labResults").countDocuments(tenantFilter),
    db.collection("payments").countDocuments(tenantFilter),
    ExternalIdMap.find(tenantFilter).sort({ _id: -1 }).limit(10).lean(),
    SyncLog.find({
      ...tenantFilter,
      dataset: { $in: datasetKeys },
    })
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
  ]);

  const latestLogByDataset = latestSyncLogs.reduce((acc, item) => {
    const key = String(item?.dataset || "").trim().toLowerCase();
    if (!key || acc[key]) return acc;
    acc[key] = item;
    return acc;
  }, {});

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
          fileName: EXPORT_DATASETS.appointments.fileName,
          description: EXPORT_DATASETS.appointments.description,
          count: appointments,
          status: latestLogByDataset.appointments?.status || "READY",
          lastSentAt: latestLogByDataset.appointments?.createdAt || null,
          lastMessage: latestLogByDataset.appointments?.message || "",
        },
        {
          key: "encounters",
          fileName: EXPORT_DATASETS.encounters.fileName,
          description: EXPORT_DATASETS.encounters.description,
          count: encounters,
          status: latestLogByDataset.encounters?.status || "READY",
          lastSentAt: latestLogByDataset.encounters?.createdAt || null,
          lastMessage: latestLogByDataset.encounters?.message || "",
        },
        {
          key: "labs",
          fileName: EXPORT_DATASETS.labs.fileName,
          description: EXPORT_DATASETS.labs.description,
          count: labs,
          status: latestLogByDataset.labs?.status || "READY",
          lastSentAt: latestLogByDataset.labs?.createdAt || null,
          lastMessage: latestLogByDataset.labs?.message || "",
        },
        {
          key: "payments",
          fileName: EXPORT_DATASETS.payments.fileName,
          description: EXPORT_DATASETS.payments.description,
          count: payments,
          status: latestLogByDataset.payments?.status || "READY",
          lastSentAt: latestLogByDataset.payments?.createdAt || null,
          lastMessage: latestLogByDataset.payments?.message || "",
        },
      ],
      externalMappings,
    },
  });
});

const sendGovExportDataset = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantId = mustTenantObjectId(req);
  const exportData = await buildExportDataset(db, { tenantId }, req.params?.dataset);
  const item = await createExportSyncLog({
    tenantId,
    dataset: exportData.dataset,
    entity: exportData.entity,
    count: exportData.count,
    fileName: exportData.fileName,
    actorUserId: req.user?.id || "",
  });

  res.status(201).json({
    item: {
      ...item,
      fileName: exportData.fileName,
      recordCount: exportData.count,
    },
  });
});

const getGovAuditLogs = asyncHandler(async (req, res) => {
  const tenantFilter = getTenantFilter(req);
  const limit = Math.max(1, Math.min(Number(req.query?.limit || 20), 100));
  const auditQuery = { ...tenantFilter };
  const syncQuery = { ...tenantFilter };

  if (req.query?.entity) {
    auditQuery.entity = String(req.query.entity).trim().toUpperCase();
  }
  if (req.query?.action) {
    auditQuery.action = String(req.query.action).trim().toUpperCase();
  }

  if (req.query?.syncDataset) {
    syncQuery.dataset = String(req.query.syncDataset).trim().toLowerCase();
  }
  if (req.query?.syncStatus) {
    syncQuery.status = String(req.query.syncStatus).trim().toUpperCase();
  }
  if (req.query?.syncDirection) {
    syncQuery.direction = String(req.query.syncDirection).trim().toUpperCase();
  }

  setObjectIdOrStringFilter(auditQuery, "entityId", req.query?.entityId);
  setObjectIdOrStringFilter(auditQuery, "patientId", req.query?.patientId);
  setObjectIdOrStringFilter(auditQuery, "encounterId", req.query?.encounterId);
  setObjectIdOrStringFilter(auditQuery, "appointmentId", req.query?.appointmentId);

  const [auditLogs, syncLogs] = await Promise.all([
    AuditLog.find(auditQuery).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
    SyncLog.find(syncQuery).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
  ]);

  res.json({
    item: {
      auditLogs,
      syncLogs,
      syncSummary: {
        total: syncLogs.length,
        failed: syncLogs.filter((item) => ["FAILED", "ERROR"].includes(String(item.status || "").toUpperCase())).length,
      },
    },
  });
});

const retryGovSyncLog = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantId = mustTenantObjectId(req);
  const syncLogId = toObjectId(req.params?.id);
  if (!syncLogId) {
    throw new HttpError(400, "Invalid sync log id");
  }

  const sourceLog = await SyncLog.findOne({ _id: syncLogId, tenantId }).lean();
  if (!sourceLog) {
    throw new HttpError(404, "Sync log not found");
  }

  const normalizedStatus = String(sourceLog.status || "").trim().toUpperCase();
  if (!["FAILED", "ERROR"].includes(normalizedStatus)) {
    throw new HttpError(409, "Only failed sync logs can be retried");
  }

  const exportData = await buildExportDataset(db, { tenantId }, sourceLog.dataset);
  const item = await createExportSyncLog({
    tenantId,
    dataset: exportData.dataset,
    entity: exportData.entity,
    count: exportData.count,
    fileName: exportData.fileName,
    actorUserId: req.user?.id || "",
    retryCount: Number(sourceLog.retryCount || 0) + 1,
    sourceLogId: sourceLog._id,
  });

  await SyncLog.updateOne(
    { _id: sourceLog._id, tenantId },
    {
      $set: {
        lastRetryAt: new Date(),
        lastRetryBy: req.user?.id || "",
        lastRetryLogId: item._id,
      },
    }
  );

  res.status(201).json({ item });
});

const getGovExportDataset = asyncHandler(async (req, res) => {
  const db = mongoose.connection.db;
  if (!db) throw new HttpError(500, "Database connection is not ready");

  const tenantFilter = getTenantFilter(req);
  const exportData = await buildExportDataset(db, tenantFilter, req.params?.dataset);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${exportData.fileName}"`);
  res.send(toCsv(exportData.rows));
});

module.exports = {
  getGovDashboard,
  getGovReports,
  createGovReportSnapshot,
  getGovEpidemicSignals,
  getGovExportSummary,
  sendGovExportDataset,
  getGovAuditLogs,
  retryGovSyncLog,
  getGovExportDataset,
};
