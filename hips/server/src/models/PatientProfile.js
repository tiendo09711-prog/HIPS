const mongoose = require("mongoose");

const PatientProfileSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    patientCode: { type: String, default: "", trim: true, index: true },
    fullName: { type: String, required: true, trim: true, index: true },
    gender: { type: String, default: "" },
    dob: { type: Date, default: null },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, default: "" },
    address: { type: String, default: "" },
    currentResidence: {
      provinceCode: { type: String, default: "" },
      provinceName: { type: String, default: "" },
      wardCode: { type: String, default: "" },
      wardName: { type: String, default: "" },
      houseNumber: { type: String, default: "" },
      fullText: { type: String, default: "" },
    },
    identityNo: { type: String, default: "" },
    identityDocument: { type: String, default: "" },
    healthInsurance: {
      insuranceObject: { type: String, default: "" },
      cardNumber: { type: String, default: "" },
      initialRegistrationPlace: { type: String, default: "" },
      benefitLevel: { type: String, default: "" },
      referralPaper: { type: String, default: "" },
    },
    emergencyContact: {
      name: { type: String, default: "" },
      phone: { type: String, default: "" },
      relation: { type: String, default: "" },
    },

    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, collection: "patientProfiles" }
);

PatientProfileSchema.index({ tenantId: 1, userId: 1 }, { unique: true, sparse: true });
PatientProfileSchema.index({ tenantId: 1, phone: 1 });
PatientProfileSchema.index(
  { tenantId: 1, patientCode: 1 },
  { unique: true, sparse: true, partialFilterExpression: { patientCode: { $type: "string", $ne: "" } } }
);

const PatientProfile = mongoose.model("PatientProfile", PatientProfileSchema);

module.exports = { PatientProfile };
