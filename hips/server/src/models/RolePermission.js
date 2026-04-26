const mongoose = require("mongoose");

const RolePermissionSchema = new mongoose.Schema(
  {
    roleId: { type: mongoose.Schema.Types.ObjectId, ref: "Role", required: true, index: true },
    permissionCode: { type: String, required: true, trim: true, uppercase: true, index: true },
  },
  { collection: "rolePermissions" }
);

RolePermissionSchema.index({ roleId: 1, permissionCode: 1 }, { unique: true });

const RolePermission = mongoose.model("RolePermission", RolePermissionSchema);

module.exports = { RolePermission };
