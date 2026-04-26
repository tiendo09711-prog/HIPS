const mongoose = require("mongoose");

const SyncLogSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    type: { type: String, default: "", trim: true, index: true },
    dataset: { type: String, default: "", trim: true, index: true },
    entity: { type: String, default: "", trim: true, index: true },
    entityId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    status: { type: String, default: "", trim: true, index: true },
    direction: { type: String, default: "" },
    requestId: { type: String, default: "" },
    message: { type: String, default: "" },
    errorMessage: { type: String, default: "" },
    retryCount: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    payload: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { collection: "syncLogs", strict: false }
);

SyncLogSchema.index({ tenantId: 1, createdAt: -1, _id: -1 });
SyncLogSchema.index({ tenantId: 1, dataset: 1, createdAt: -1, _id: -1 });

const SyncLog = mongoose.model("SyncLog", SyncLogSchema);

module.exports = { SyncLog };
