require("dotenv").config();
const mongoose = require("mongoose");
const { connectDB } = require("../src/config/db");
const { Schedule } = require("../src/models/Schedule");

const SCHEDULE_DAY_INDEX = "tenantId_1_staffId_1_date_1";

async function run() {
  await connectDB();

  const indexes = await Schedule.collection.indexes();
  const existingIndex = indexes.find((item) => item.name === SCHEDULE_DAY_INDEX);

  if (existingIndex?.unique) {
    await Schedule.collection.dropIndex(SCHEDULE_DAY_INDEX);
    console.log(`[HIPS] Dropped unique schedule index: ${SCHEDULE_DAY_INDEX}`);
  } else if (existingIndex) {
    console.log(`[HIPS] Schedule index is already non-unique: ${SCHEDULE_DAY_INDEX}`);
  }

  await Schedule.collection.createIndex({ tenantId: 1, staffId: 1, date: 1 }, { name: SCHEDULE_DAY_INDEX });
  console.log(`[HIPS] Ensured non-unique schedule index: ${SCHEDULE_DAY_INDEX}`);
}

run()
  .catch((error) => {
    console.error("[HIPS] Schedule index migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
