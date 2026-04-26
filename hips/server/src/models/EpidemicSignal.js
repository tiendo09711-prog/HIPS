const mongoose = require("mongoose");

const EpidemicSignalSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    syndromeCode: { type: String, default: "", trim: true, index: true },
    syndromeName: { type: String, default: "" },
    count: { type: Number, default: 0 },
    date: { type: Date, default: null, index: true },
    severity: { type: String, default: "" },
    note: { type: String, default: "" },
    metrics: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { collection: "epidemicSignals", strict: false }
);

EpidemicSignalSchema.index({ tenantId: 1, date: -1, _id: -1 });

const EpidemicSignal = mongoose.model("EpidemicSignal", EpidemicSignalSchema);

module.exports = { EpidemicSignal };
