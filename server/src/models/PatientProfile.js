const mongoose = require("mongoose");
const { normalizePhone } = require("../utils/phone");

const PatientProfileSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    patientCode: {
      type: String,
      required: true,
      trim: true,
      index: true,
      immutable: true,
    },

    fullName: { type: String, required: true, trim: true, index: true },
    gender: { type: String, default: "" },
    dob: { type: Date, default: null },
    phone: { type: String, required: true, trim: true, index: true, set: normalizePhone },
    email: { type: String, default: "" },
    address: { type: String, default: "" },
    identityNo: { type: String, default: "" },
    emergencyContact: {
      name: { type: String, default: "" },
      phone: { type: String, default: "", set: normalizePhone },
      relation: { type: String, default: "" },
    },

    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, collection: "patientProfiles" }
);

PatientProfileSchema.index(
  { tenantId: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: { userId: { $type: "objectId" } },
  }
);
PatientProfileSchema.index({ tenantId: 1, patientCode: 1 }, { unique: true, sparse: true });
PatientProfileSchema.index({ tenantId: 1, phone: 1 });
// TODO: after backfilling old data and deduplicating legacy profiles, consider a unique partial index on { tenantId, phone } for active/non-deleted records.

const PatientProfile = mongoose.model("PatientProfile", PatientProfileSchema);

module.exports = { PatientProfile };
