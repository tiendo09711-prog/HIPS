require("dotenv").config();
const { createApp } = require("./app");
const { connectDB } = require("./config/db");

async function bootstrap() {
  try {
    await connectDB();
  } catch (err) {
    console.error("[HIPS] MongoDB connection failed:", err.message);

    if (process.env.ALLOW_SERVER_WITHOUT_DB !== "true") {
      throw err;
    }

    console.error("[HIPS] Starting server without MongoDB because ALLOW_SERVER_WITHOUT_DB=true.");
  }

  const app = createApp();
  const port = process.env.PORT || 4000;

  app.listen(port, () => {
    console.log(`[HIPS] Server running on port ${port}`);
  });
}

bootstrap().catch((err) => {
  console.error("[HIPS] Fatal bootstrap error:", err);
  process.exit(1);
});
