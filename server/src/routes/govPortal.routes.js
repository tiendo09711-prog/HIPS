const express = require("express");
const { authRequired } = require("../middlewares/authRequired");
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

router.get("/dashboard", getGovDashboard);
router.get("/reports", getGovReports);
router.get("/epidemic-signals", getGovEpidemicSignals);
router.get("/export-summary", getGovExportSummary);
router.get("/exports/:dataset", getGovExportDataset);
router.get("/audit-logs", getGovAuditLogs);

module.exports = router;
