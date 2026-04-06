const mongoose = require("mongoose");

const MedicalRecordSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },
    medicalRecordCode: { type: String, default: "", trim: true, index: true },

    chiefComplaint: { type: String, default: "" },
    diagnosis: {
      code: { type: String, default: "" },
      name: { type: String, default: "" },
    },
    clinicalNotes: { type: String, default: "" },
    vitalSigns: {
      bp: { type: String, default: "" },
      pulse: { type: Number, default: null },
      temp: { type: Number, default: null },
      spo2: { type: Number, default: null },
      weight: { type: Number, default: null },
    },
    attachments: { type: [String], default: [] },

    revision: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedAt: { type: Date, default: Date.now, index: true },
  },
  { collection: "medicalRecords" }
);

MedicalRecordSchema.index({ tenantId: 1, patientId: 1, updatedAt: -1 });
MedicalRecordSchema.index(
  { tenantId: 1, medicalRecordCode: 1 },
  { unique: true, partialFilterExpression: { medicalRecordCode: { $type: "string", $ne: "" } } }
);

const MedicalRecord = mongoose.model("MedicalRecord", MedicalRecordSchema);

module.exports = { MedicalRecord };
