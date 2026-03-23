const mongoose = require("mongoose");

const EncounterSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", required: true, index: true },
    encounterAt: { type: Date, default: Date.now, index: true },
    status: { type: String, enum: ["IN_PROGRESS", "FINISHED"], default: "IN_PROGRESS" },
    notes: { type: String, default: "" },
  },
  { timestamps: true, collection: "encounters" }
);

EncounterSchema.index({ appointmentId: 1 }, { unique: true });
EncounterSchema.index({ tenantId: 1, patientId: 1, encounterAt: -1 });

const Encounter = mongoose.model("Encounter", EncounterSchema);

module.exports = { Encounter };
