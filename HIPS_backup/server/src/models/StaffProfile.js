const mongoose = require("mongoose");

const StaffProfileSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    staffCode: { type: String, default: "", trim: true, index: true },
    fullName: { type: String, required: true, trim: true, index: true },
    gender: { type: String, default: "" },
    dob: { type: Date, default: null },

    staffType: {
      type: String,
      enum: ["DOCTOR", "NURSE", "TECH", "PHARMACIST", "CASHIER"],
      required: true,
      index: true,
    },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", required: true, index: true },

    specialties: { type: [String], default: [] },
    licenseNo: { type: String, default: "" },
    phone: { type: String, default: "" },

    isActive: { type: Boolean, default: true, index: true },
    // mềm xoá: dùng $ne:true khi filter để không bị “lọt” case field chưa tồn tại
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, collection: "staffProfiles" }
);

StaffProfileSchema.index({ tenantId: 1, staffType: 1, departmentId: 1 });
StaffProfileSchema.index(
  { tenantId: 1, staffCode: 1 },
  { unique: true, partialFilterExpression: { staffCode: { $type: "string", $ne: "" } } }
);

const StaffProfile = mongoose.model("StaffProfile", StaffProfileSchema);

module.exports = { StaffProfile };
