const mongoose = require("mongoose");
const { asyncHandler } = require("../utils/asyncHandler");
const { HttpError } = require("../utils/httpError");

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
    db.collection("reportSnapshots").countDocuments(tenantFilter),
    db.collection("reportSnapshots").find(tenantFilter).sort({ generatedAt: -1, _id: -1 }).limit(5).toArray(),
    db.collection("epidemicSignals").find(tenantFilter).sort({ date: -1, _id: -1 }).limit(5).toArray(),
    db.collection("syncLogs").find(tenantFilter).sort({ createdAt: -1, _id: -1 }).limit(5).toArray(),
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

  const items = await db
    .collection("reportSnapshots")
    .find(query)
    .sort({ generatedAt: -1, _id: -1 })
    .toArray();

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

  const items = await db
    .collection("epidemicSignals")
    .find(query)
    .sort({ date: -1, _id: -1 })
    .toArray();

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
    db.collection("externalIdMaps").find(tenantFilter).sort({ _id: -1 }).limit(10).toArray(),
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

  const [auditLogs, syncLogs] = await Promise.all([
    db.collection("auditLogs").find(tenantFilter).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray(),
    db.collection("syncLogs").find(tenantFilter).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray(),
  ]);

  res.json({
    item: {
      auditLogs,
      syncLogs,
    },
  });
});

module.exports = {
  getGovDashboard,
  getGovReports,
  getGovEpidemicSignals,
  getGovExportSummary,
  getGovAuditLogs,
};