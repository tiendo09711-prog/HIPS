const mongoose = require("mongoose");
const {
  CLINICAL_PRESCRIPTION_STATUS,
  PHARMACY_FULFILLMENT_STATUS,
} = require("../utils/prescriptionWorkflow");

const DispenseEventSchema = new mongoose.Schema(
  {
    dispensedAt: { type: Date, default: Date.now },
    dispensedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    note: { type: String, default: "" },
    items: {
      type: [
        {
          drugCode: { type: String, default: "" },
          drugName: { type: String, default: "" },
          quantity: { type: Number, default: 0 },
          unitPrice: { type: Number, default: 0 },
          lineTotal: { type: Number, default: 0 },
          stockBefore: { type: Number, default: null },
          stockAfter: { type: Number, default: null },
        },
      ],
      default: [],
    },
  },
  { _id: false }
);

const PrescriptionSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },
    prescribedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    sentToPharmacyByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    sentToPharmacyAt: { type: Date, default: null },
    revisionNo: { type: Number, default: 1 },
    supersedesPrescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", default: null },
    clinicalStatus: {
      type: String,
      default: CLINICAL_PRESCRIPTION_STATUS.DRAFT,
      index: true,
    },
    pharmacyFulfillmentStatus: {
      type: String,
      default: PHARMACY_FULFILLMENT_STATUS.PENDING_PHARMACY,
      index: true,
    },

    medications: {
      type: [
        {
          inventoryDrugId: { type: mongoose.Schema.Types.ObjectId, ref: "DrugInventory", default: null },
          drugCode: { type: String, default: "" },
          drugName: { type: String, default: "" },
          category: { type: String, default: "" },
          ingredient: { type: String, default: "" },
          usageInstructions: { type: String, default: "" },
          dose: { type: Number, default: null },
          unit: { type: String, default: "" },
          frequency: { type: String, default: "" },
          days: { type: Number, default: null },
          quantity: { type: Number, default: null },
          note: { type: String, default: "" },
          quotedQty: { type: Number, default: null },
          quotedUnitPrice: { type: Number, default: null },
          quotedLineTotal: { type: Number, default: null },
          quotedAt: { type: Date, default: null },
          quotedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
          dispensedQty: { type: Number, default: 0 },
          stockDeductedQty: { type: Number, default: 0 },
          stockAfterDispense: { type: Number, default: null },
          dispenseNote: { type: String, default: "" },
          dispensedUnitPriceSnapshot: { type: Number, default: null },
          dispensedLineTotal: { type: Number, default: null },
        },
      ],
      default: [],
    },

    status: { type: String, default: "DRAFT" },
    dispensingStatus: { type: String, default: "NOT_DISPENSED" },
    reviewedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: "" },
    pricingQuotedAt: { type: Date, default: null },
    pricingQuotedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    dispensedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    dispensedAt: { type: Date, default: null },
    instructionNote: { type: String, default: "" },
    instructionConfirmed: { type: Boolean, default: false },
    instructionConfirmedAt: { type: Date, default: null },
    instructionConfirmedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    counseledAt: { type: Date, default: null },
    counseledByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    counselingNote: { type: String, default: "" },
    notPurchasedAt: { type: Date, default: null },
    notPurchasedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    notPurchasedReason: { type: String, default: "" },
    voidedByPharmacyAt: { type: Date, default: null },
    voidedByPharmacyStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    voidedByPharmacyReason: { type: String, default: "" },
    dispenseEvents: { type: [DispenseEventSchema], default: [] },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { collection: "prescriptions" }
);

PrescriptionSchema.index({ tenantId: 1, patientId: 1, createdAt: -1 });
PrescriptionSchema.index({ tenantId: 1, clinicalStatus: 1, pharmacyFulfillmentStatus: 1, createdAt: -1 });

const Prescription = mongoose.model("Prescription", PrescriptionSchema);

module.exports = { Prescription };
