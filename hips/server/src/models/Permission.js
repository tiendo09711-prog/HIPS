const mongoose = require("mongoose");

const PermissionSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, default: "" },
  },
  { collection: "permissions" }
);

const Permission = mongoose.model("Permission", PermissionSchema);

module.exports = { Permission };
