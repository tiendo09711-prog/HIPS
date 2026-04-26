const { HttpError } = require("../utils/httpError");

function notFoundHandler(req, res) {
  res.status(404).json({
    message: "Not Found",
    path: req.originalUrl,
  });
}

function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  const statusCode = err instanceof HttpError ? err.statusCode : 500;

  if (process.env.NODE_ENV !== "production") {
    console.error("[HIPS] Error:", err);
  }

  res.status(statusCode).json({
    message: err.message || "Internal Server Error",
    details: err.details || undefined,
  });
}

module.exports = { notFoundHandler, errorHandler };
