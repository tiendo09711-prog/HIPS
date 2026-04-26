const mongoose = require("mongoose");

const BillingItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ["EXAM", "LAB", "MEDICATION", "DEPOSIT", "ADJUSTMENT"],
      default: "ADJUSTMENT",
    },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    settlementStage: {
      type: String,
      enum: ["DEPOSIT", "FINAL"],
      default: "FINAL",
    },
    status: {
      type: String,
      enum: ["BILLED", "VOID"],
      default: "BILLED",
    },
    sourceModel: { type: String, default: "" },
    sourceId: { type: String, default: "" },
    sourceKey: { type: String, default: "" },
    note: { type: String, default: "" },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const PaymentTransactionSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ["PAYMENT", "REFUND"],
      default: "PAYMENT",
    },
    stage: {
      type: String,
      enum: ["DEPOSIT", "FINAL", "REFUND"],
      default: "FINAL",
    },
    amount: { type: Number, default: 0 },
    currency: { type: String, default: "VND" },
    method: { type: String, default: "MOCK" },
    status: {
      type: String,
      enum: ["PENDING", "COMPLETED", "FAILED"],
      default: "PENDING",
    },
    providerRef: { type: String, default: "" },
    note: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    paidAt: { type: Date, default: null, index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const PaymentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, ref: "Encounter", default: null, index: true },

    invoiceNumber: { type: String, default: "", index: true },
    currency: { type: String, default: "VND" },
    status: {
      type: String,
      enum: [
        "DRAFT",
        "UNPAID",
        "PARTIALLY_PAID",
        "PAID",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
        "VOID",
      ],
      default: "UNPAID",
      index: true,
    },
    settlementStatus: {
      type: String,
      enum: [
        "DEPOSIT_DUE",
        "DEPOSIT_PAID",
        "BALANCE_DUE",
        "SETTLED",
        "REFUND_PENDING",
        "REFUNDED",
        "VOID",
      ],
      default: "DEPOSIT_DUE",
      index: true,
    },

    billingItems: { type: [BillingItemSchema], default: [] },
    transactions: { type: [PaymentTransactionSchema], default: [] },

    totalAmount: { type: Number, default: 0 },
    depositAmount: { type: Number, default: 0 },
    finalAmount: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },
    amountRefunded: { type: Number, default: 0 },
    amountOutstanding: { type: Number, default: 0 },
    depositPaid: { type: Number, default: 0 },
    depositDue: { type: Number, default: 0 },
    balanceDue: { type: Number, default: 0 },

    lastPaymentAt: { type: Date, default: null, index: true },
    refundedAt: { type: Date, default: null, index: true },
    cancelledAt: { type: Date, default: null },
    note: { type: String, default: "" },

    amount: { type: Number, default: 0 },
    method: { type: String, default: "MOCK" },
    paidAt: { type: Date, default: null, index: true },
    providerRef: { type: String, default: "" },
  },
  {
    collection: "payments",
    timestamps: true,
  }
);

PaymentSchema.index({ tenantId: 1, patientId: 1, updatedAt: -1 });
PaymentSchema.index({ tenantId: 1, appointmentId: 1 }, { unique: true, partialFilterExpression: { appointmentId: { $type: "objectId" } } });
PaymentSchema.index({ tenantId: 1, invoiceNumber: 1 }, { unique: true, partialFilterExpression: { invoiceNumber: { $type: "string", $ne: "" } } });

const Payment = mongoose.model("Payment", PaymentSchema);

module.exports = { Payment };
