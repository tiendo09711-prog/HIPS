require("dotenv").config();
const mongoose = require("mongoose");

const { StaffProfile } = require("../src/models/StaffProfile");

async function run() {
  if (!process.env.MONGO_URI) {
    throw new Error("Missing MONGO_URI");
  }

  await mongoose.connect(process.env.MONGO_URI, {
    autoIndex: true,
  });

  const result = await StaffProfile.updateMany(
    {
      $or: [
        { staffType: { $exists: false } },
        { staffType: null },
        { staffType: { $ne: "DOCTOR" } },
      ],
    },
    {
      $set: { staffType: "DOCTOR" },
    }
  );

  console.log("[normalize-staff-doctor] matched:", result.matchedCount);
  console.log("[normalize-staff-doctor] modified:", result.modifiedCount);

  await mongoose.disconnect();
}

run().catch((error) => {
  console.error("[normalize-staff-doctor] error:", error);
  process.exit(1);
});
