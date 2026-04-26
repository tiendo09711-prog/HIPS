const mongoose = require("mongoose");

const AuthOtpSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    purpose: {
      type: String,
      enum: ["PUBLIC_BOOKING", "PATIENT_REGISTER"],
      default: "PUBLIC_BOOKING",
      index: true,
    },
    code: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "VERIFIED", "CONSUMED", "EXPIRED"],
      default: "PENDING",
      index: true,
    },
    requestedAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, required: true, index: true },
    verifiedAt: { type: Date, default: null },
    consumedAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    meta: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { collection: "authOtps" }
);

AuthOtpSchema.index({ tenantId: 1, phone: 1, purpose: 1, requestedAt: -1 });

const AuthOtp = mongoose.model("AuthOtp", AuthOtpSchema);

module.exports = { AuthOtp };
