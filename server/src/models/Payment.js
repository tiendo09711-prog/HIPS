const mongoose = require("mongoose");

const PaymentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },

    amount: { type: Number, required: true, default: 0 },
    currency: { type: String, default: "VND" },
    method: { type: String, default: "MOCK" },
    status: { type: String, enum: ["PENDING", "PAID", "FAILED"], default: "PENDING", index: true },

    paidAt: { type: Date, default: null, index: true },
    providerRef: { type: String, default: "" },
  },
  { collection: "payments" }
);

PaymentSchema.index({ tenantId: 1, patientId: 1, paidAt: -1 });

const Payment = mongoose.model("Payment", PaymentSchema);

module.exports = { Payment };