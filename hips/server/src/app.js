const express = require("express");
const path = require("path");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");

const { corsMiddleware } = require("./config/cors");
const routes = require("./routes");
const { notFoundHandler, errorHandler } = require("./middlewares/errorHandler");

function createApp() {
  const app = express();
  const uploadsRoot = path.resolve(__dirname, "..", "uploads");

  // Render sits behind a proxy; trust it so secure/cross-site cookie flows behave correctly.
  app.set("trust proxy", 1);

  app.use(helmet());

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(morgan("dev"));
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.use(cookieParser());
  app.use(corsMiddleware);
  app.use("/uploads", express.static(uploadsRoot));

  app.use("/api", routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
