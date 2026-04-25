require("dotenv").config();
const { createApp } = require("./app");
const { connectDB } = require("./config/db");

async function bootstrap() {
  await connectDB();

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
