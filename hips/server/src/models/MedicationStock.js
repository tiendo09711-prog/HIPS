const mongoose = require("mongoose");

const MedicationStockSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    drugCode: { type: String, default: "", trim: true, index: true },
    drugName: { type: String, required: true, trim: true, index: true },
    unit: { type: String, default: "", trim: true },
    quantityOnHand: { type: Number, default: 0 },
    updatedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: "medicationStocks" }
);

MedicationStockSchema.index({ tenantId: 1, drugCode: 1 }, { unique: true, partialFilterExpression: { drugCode: { $type: "string", $ne: "" } } });
MedicationStockSchema.index({ tenantId: 1, drugName: 1 });

const MedicationStock = mongoose.model("MedicationStock", MedicationStockSchema);

module.exports = { MedicationStock };
