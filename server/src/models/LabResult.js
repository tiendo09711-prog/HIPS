const mongoose = require("mongoose");

const LabResultSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },

    orderedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    items: {
      type: [
        {
          testCode: { type: String, default: "" },
          testName: { type: String, default: "" },
          value: { type: mongoose.Schema.Types.Mixed, default: "" },
          unit: { type: String, default: "" },
          refRange: { type: String, default: "" },
          flag: { type: String, default: "" },
        },
      ],
      default: [],
    },

    resultAt: { type: Date, default: null, index: true },
    status: { type: String, default: "FINAL" },
    note: { type: String, default: "" },
  },
  { collection: "labResults" }
);

LabResultSchema.index({ tenantId: 1, patientId: 1, resultAt: -1 });

const LabResult = mongoose.model("LabResult", LabResultSchema);

module.exports = { LabResult };