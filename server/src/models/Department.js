const mongoose = require("mongoose");

const DepartmentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    location: { type: String, default: "" },
    phone: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { collection: "departments" }
);

DepartmentSchema.index({ tenantId: 1, name: 1 }, { unique: true });

const Department = mongoose.model("Department", DepartmentSchema);

module.exports = { Department };
