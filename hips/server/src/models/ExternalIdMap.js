const mongoose = require("mongoose");

const ExternalIdMapSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    sourceSystem: { type: String, default: "", trim: true, index: true },
    localCollection: { type: String, default: "", trim: true, index: true },
    localId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    externalId: { type: String, default: "", trim: true, index: true },
    externalCode: { type: String, default: "", trim: true, index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: "externalIdMaps", strict: false }
);

ExternalIdMapSchema.index({ tenantId: 1, createdAt: -1, _id: -1 });

const ExternalIdMap = mongoose.model("ExternalIdMap", ExternalIdMapSchema);

module.exports = { ExternalIdMap };
