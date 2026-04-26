const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
const { requirePermission } = require("../middlewares/requirePermission");
const { requireRole } = require("../middlewares/requireRole");
const {
  createGovReportSnapshot,
  getGovAuditLogs,
  getGovDashboard,
  getGovEpidemicSignals,
  getGovExportDataset,
  getGovExportSummary,
  getGovReports,
  retryGovSyncLog,
  sendGovExportDataset,
} = require("../controllers/govPortal.controller");

const router = express.Router();

router.use(authRequired, requireRole("GOV", "ADMIN"));

router.get("/dashboard", requirePermission("REPORT_VIEW"), getGovDashboard);
router.get("/reports", requirePermission("REPORT_VIEW"), getGovReports);
router.post("/reports/generate", requirePermission("REPORT_VIEW"), createGovReportSnapshot);
router.get("/epidemic-signals", requirePermission("EPIDEMIC_REPORT_VIEW"), getGovEpidemicSignals);
router.get("/export-summary", requirePermission("REPORT_VIEW"), getGovExportSummary);
router.post("/exports/:dataset/send", requirePermission("REPORT_VIEW"), sendGovExportDataset);
router.get("/exports/:dataset", requirePermission("REPORT_VIEW"), getGovExportDataset);
router.get("/audit-logs", requirePermission("REPORT_VIEW"), getGovAuditLogs);
router.post("/sync/:id/retry", requirePermission("REPORT_VIEW"), retryGovSyncLog);

module.exports = router;
