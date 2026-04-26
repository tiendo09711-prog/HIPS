const mongoose = require("mongoose");

const DB_READY_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

function buildDirectMongoUri(srvUri) {
  const directHosts = process.env.MONGO_DIRECT_HOSTS;
  if (!directHosts) return null;

  const parsed = new URL(srvUri);
  if (parsed.protocol !== "mongodb+srv:") return null;

  const params = new URLSearchParams(parsed.search);
  params.set("tls", "true");

  if (!params.has("authSource")) {
    params.set("authSource", "admin");
  }

  if (process.env.MONGO_DIRECT_REPLICA_SET && !params.has("replicaSet")) {
    params.set("replicaSet", process.env.MONGO_DIRECT_REPLICA_SET);
  }

  const auth = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@`
    : "";
  const databasePath = parsed.pathname || "/";

  return `mongodb://${auth}${directHosts}${databasePath}?${params.toString()}`;
}

function shouldTryDirectUriFallback(error) {
  return error?.syscall === "querySrv" || String(error?.message || "").includes("querySrv");
}

function getDbStatus() {
  return {
    state: DB_READY_STATES[mongoose.connection.readyState] || "unknown",
    readyState: mongoose.connection.readyState,
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
  };
}

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("Missing MONGO_URI in .env");

  mongoose.set("strictQuery", true);

  const options = {
    autoIndex: process.env.NODE_ENV !== "production",
    serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 10000),
  };

  try {
    await mongoose.connect(uri, options);
  } catch (error) {
    const directUri = buildDirectMongoUri(uri);

    if (!directUri || !shouldTryDirectUriFallback(error)) {
      throw error;
    }

    console.warn("[HIPS] MongoDB SRV lookup failed. Retrying with direct Atlas hosts...");
    await mongoose.connect(directUri, options);
  }

  console.log("[HIPS] MongoDB connected");
}

module.exports = { connectDB, getDbStatus };
