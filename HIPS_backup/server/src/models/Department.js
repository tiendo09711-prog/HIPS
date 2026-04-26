const mongoose = require("mongoose");

const DepartmentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    departmentCode: { type: String, default: "", trim: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    location: { type: String, default: "" },
    phone: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { collection: "departments" }
);

DepartmentSchema.index({ tenantId: 1, name: 1 }, { unique: true });
DepartmentSchema.index(
  { tenantId: 1, departmentCode: 1 },
  { unique: true, partialFilterExpression: { departmentCode: { $type: "string", $ne: "" } } }
);

const Department = mongoose.model("Department", DepartmentSchema);

module.exports = { Department };
