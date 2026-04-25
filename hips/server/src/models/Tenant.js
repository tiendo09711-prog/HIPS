const mongoose = require("mongoose");

const TenantSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    appointmentCancelCutoffHours: { type: Number, default: 24, min: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "tenants" }
);

const Tenant = mongoose.model("Tenant", TenantSchema);

module.exports = { Tenant };
