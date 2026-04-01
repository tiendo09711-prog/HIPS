const mongoose = require("mongoose");

const ReportSnapshotSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    reportType: { type: String, default: "", trim: true, index: true },
    period: {
      from: { type: String, default: "" },
      to: { type: String, default: "" },
    },
    metrics: { type: mongoose.Schema.Types.Mixed, default: null },
    generatedAt: { type: Date, default: Date.now, index: true },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { collection: "reportSnapshots", strict: false }
);

ReportSnapshotSchema.index({ tenantId: 1, generatedAt: -1, _id: -1 });

const ReportSnapshot = mongoose.model("ReportSnapshot", ReportSnapshotSchema);

module.exports = { ReportSnapshot };
