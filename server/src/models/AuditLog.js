const mongoose = require("mongoose");

const AuditLogSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    action: { type: String, required: true, trim: true, uppercase: true, index: true },
    entity: { type: String, required: true, trim: true, uppercase: true, index: true },
    entityId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    patientId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    encounterId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    appointmentId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    actor: { type: mongoose.Schema.Types.Mixed, default: null },
    summary: { type: String, default: "" },
    revision: { type: Number, default: 0 },
    changedFields: { type: [String], default: [] },
    changes: { type: [mongoose.Schema.Types.Mixed], default: [] },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { collection: "auditLogs", strict: false }
);

AuditLogSchema.index({ tenantId: 1, createdAt: -1, _id: -1 });

const AuditLog = mongoose.model("AuditLog", AuditLogSchema);

module.exports = { AuditLog };
