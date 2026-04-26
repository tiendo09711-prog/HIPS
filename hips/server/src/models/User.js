const mongoose = require("mongoose");

// roles: PATIENT / STAFF / ADMIN / GOV (the 5 portals share backend + SSO)
const UserSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true },

    role: { type: String, enum: ["PATIENT", "STAFF", "ADMIN", "GOV"], required: true, index: true },
    status: { type: String, enum: ["ACTIVE", "BLOCKED"], default: "ACTIVE" },

    lastLoginAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "users" }
);

UserSchema.index({ tenantId: 1, role: 1 });

const User = mongoose.model("User", UserSchema);

module.exports = { User };
