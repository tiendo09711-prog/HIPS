const mongoose = require("mongoose");

const PrescriptionSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },

    prescribedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },

    medications: {
      type: [
        {
          drugCode: { type: String, default: "" },
          drugName: { type: String, default: "" },
          dose: { type: Number, default: null },
          unit: { type: String, default: "" },
          frequency: { type: String, default: "" },
          days: { type: Number, default: null },
          note: { type: String, default: "" },
        },
      ],
      default: [],
    },

    status: { type: String, default: "ISSUED" },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { collection: "prescriptions" }
);

PrescriptionSchema.index({ tenantId: 1, patientId: 1, createdAt: -1 });

const Prescription = mongoose.model("Prescription", PrescriptionSchema);

module.exports = { Prescription };