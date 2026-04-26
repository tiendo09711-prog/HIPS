require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const { Tenant } = require("../src/models/Tenant");
const { User } = require("../src/models/User");

async function run() {
  if (!process.env.MONGO_URI) throw new Error("Missing MONGO_URI");
  if (!process.env.JWT_SECRET) throw new Error("Missing JWT_SECRET");

  await mongoose.connect(process.env.MONGO_URI, {
    autoIndex: true,
  });

  const tenantCode = process.env.SEED_TENANT_CODE || "BV001";
  const tenantName = process.env.SEED_TENANT_NAME || "Bệnh viện Đa khoa PTIT";

  let tenant = await Tenant.findOne({ code: tenantCode });
  if (!tenant) {
    tenant = await Tenant.create({
      code: tenantCode,
      name: tenantName,
      address: "",
      phone: "",
      isActive: true,
      createdAt: new Date(),
    });
    console.log("[seed] created tenant:", tenant.code);
  } else {
    console.log("[seed] tenant exists:", tenant.code);
  }

  async function upsertUser({ email, username, password, role }) {
    const passwordHash = await bcrypt.hash(password, 10);
    const doc = await User.findOneAndUpdate(
      { $or: [{ email: email.toLowerCase() }, { username }] },
      {
        $set: {
          tenantId: tenant._id,
          email: email.toLowerCase(),
          username,
          passwordHash,
          role,
          status: "ACTIVE",
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true, new: true }
    );
    console.log(`[seed] upsert user ${role}:`, doc.email);
  }

  await upsertUser({
    email: process.env.SEED_ADMIN_EMAIL || "admin@hips.local",
    username: process.env.SEED_ADMIN_USERNAME || "admin",
    password: process.env.SEED_ADMIN_PASSWORD || "123456",
    role: "ADMIN",
  });

  await upsertUser({
    email: process.env.SEED_STAFF_EMAIL || "staff@hips.local",
    username: process.env.SEED_STAFF_USERNAME || "staff01",
    password: process.env.SEED_STAFF_PASSWORD || "123456",
    role: "STAFF",
  });

  await upsertUser({
    email: process.env.SEED_PATIENT_EMAIL || "patient@hips.local",
    username: process.env.SEED_PATIENT_USERNAME || "patient01",
    password: process.env.SEED_PATIENT_PASSWORD || "123456",
    role: "PATIENT",
  });

  await mongoose.disconnect();
  console.log("[seed] done");
}

run().catch((e) => {
  console.error("[seed] error:", e);
  process.exit(1);
});
