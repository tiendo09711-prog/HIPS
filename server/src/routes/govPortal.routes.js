const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
const { requirePermission } = require("../middlewares/requirePermission");
const { requireRole } = require("../middlewares/requireRole");
const {
  getGovAuditLogs,
  getGovDashboard,
  getGovEpidemicSignals,
  getGovExportDataset,
  getGovExportSummary,
  getGovReports,
} = require("../controllers/govPortal.controller");

const router = express.Router();

router.use(authRequired, requireRole("GOV", "ADMIN"));

router.get("/dashboard", requirePermission("REPORT_VIEW"), getGovDashboard);
router.get("/reports", requirePermission("REPORT_VIEW"), getGovReports);
router.get("/epidemic-signals", requirePermission("EPIDEMIC_REPORT_VIEW"), getGovEpidemicSignals);
router.get("/export-summary", requirePermission("REPORT_VIEW"), getGovExportSummary);
router.get("/exports/:dataset", requirePermission("REPORT_VIEW"), getGovExportDataset);
router.get("/audit-logs", requirePermission("REPORT_VIEW"), getGovAuditLogs);

module.exports = router;
