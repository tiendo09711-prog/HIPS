const mongoose = require("mongoose");

const RoleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, default: "" },
  },
  { collection: "roles" }
);

const Role = mongoose.model("Role", RoleSchema);

module.exports = { Role };
