const cors = require("cors");

function parseOrigins() {
  const raw = process.env.CORS_ORIGINS || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const allowedOrigins = parseOrigins();

function normalizeOrigin(origin) {
  try {
    const u = new URL(origin);
    // Treat localhost and 127.0.0.1 as the same in dev
    if (u.hostname === "127.0.0.1") u.hostname = "localhost";
    return u.origin;
  } catch {
    return origin;
  }
}

const corsMiddleware = cors({
  origin(origin, cb) {
    // Allow server-to-server / Postman (no origin)
    if (!origin) return cb(null, true);

    // Allow all if env not set (dev convenience)
    if (allowedOrigins.length === 0) return cb(null, true);

    const normalized = normalizeOrigin(origin);
    const normalizedAllowed = allowedOrigins.map(normalizeOrigin);
    if (normalizedAllowed.includes(normalized)) return cb(null, true);
    return cb(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
});

module.exports = { corsMiddleware };
