const mongoose = require("mongoose");

const DrugInventorySchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    drugCode: { type: String, required: true, trim: true, uppercase: true, index: true },
    drugName: { type: String, required: true, trim: true, index: true },
    purchasePrice: { type: Number, default: 0, min: 0 },
    sellingPrice: { type: Number, default: 0, min: 0 },
    quantity: { type: Number, default: 0, min: 0 },
    origin: { type: String, default: "", trim: true },
    manufacturer: { type: String, default: "", trim: true },
    ingredient: { type: String, default: "", trim: true },
    manufactureDate: { type: Date, default: null },
    usageInstructions: { type: String, default: "", trim: true },
    category: { type: String, default: "", trim: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
    createdByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    updatedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "drugInventory",
  }
);

DrugInventorySchema.index({ tenantId: 1, drugCode: 1 }, { unique: true });
DrugInventorySchema.index({ tenantId: 1, drugName: 1 });
DrugInventorySchema.index({ tenantId: 1, category: 1, isActive: 1 });

const DrugInventory = mongoose.model("DrugInventory", DrugInventorySchema);

module.exports = { DrugInventory };
