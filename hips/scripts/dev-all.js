const { spawn } = require("child_process");
const path = require("path");

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const rootDir = path.resolve(__dirname, "..");
const shellCmd = process.env.ComSpec || "cmd.exe";

const services = [
  {
    name: "server",
    cwd: "server",
    args: ["--silent", "run", "dev"],
  },
  {
    name: "public",
    cwd: "apps/public-portal/client",
    args: ["--silent", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173", "--strictPort"],
  },
  {
    name: "patient",
    cwd: "apps/patient-portal",
    args: ["--silent", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5174", "--strictPort"],
  },
  {
    name: "staff",
    cwd: "apps/staff-portal",
    args: ["--silent", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5175", "--strictPort"],
  },
  {
    name: "admin",
    cwd: "apps/admin-portal",
    args: ["--silent", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5176", "--strictPort"],
  },
  {
    name: "gov",
    cwd: "apps/gov-portal",
    args: ["--silent", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5177", "--strictPort"],
  },
  {
    name: "sso",
    cwd: "apps/HIPSSSO",
    args: ["--silent", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5178", "--strictPort"],
  },
];

const colors = ["36", "32", "35", "34", "33", "96", "92"];
const children = new Set();
let shuttingDown = false;

function log(service, index, chunk) {
  const prefix = `\x1b[${colors[index % colors.length]}m[${service.name}]\x1b[0m`;
  String(chunk)
    .split(/\r?\n/)
    .filter(Boolean)
    .forEach((line) => console.log(`${prefix} ${line}`));
}

function quoteCmdArg(value) {
  const raw = String(value);
  if (/^[A-Za-z0-9_./:=@-]+$/.test(raw)) return raw;
  return `"${raw.replace(/"/g, '\\"')}"`;
}

function spawnNpm(args, options) {
  if (process.platform !== "win32") {
    return spawn(npmCmd, args, options);
  }

  const command = [npmCmd, ...args].map(quoteCmdArg).join(" ");
  return spawn(shellCmd, ["/d", "/s", "/c", command], options);
}

function stopAll(signal = "SIGTERM") {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (child.killed) continue;

    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } else {
      child.kill(signal);
    }
  }
}

if (process.argv.includes("--dry-run")) {
  services.forEach((service) => {
    console.log(`${service.name}: npm ${service.args.join(" ")} (${service.cwd})`);
  });
  process.exit(0);
}

console.log("[hips] Starting backend and 6 frontends...");
console.log("[hips] Backend: http://localhost:4000");
console.log("[hips] Frontends: http://localhost:5173 - http://localhost:5178");
console.log("[hips] Press Ctrl+C to stop all services.");

services.forEach((service, index) => {
  let child;

  try {
    child = spawnNpm(service.args, {
      cwd: path.join(rootDir, service.cwd),
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
  } catch (error) {
    console.error(`[hips] Failed to start ${service.name}: ${error.message}`);
    stopAll();
    process.exitCode = 1;
    return;
  }

  children.add(child);
  child.stdout.on("data", (chunk) => log(service, index, chunk));
  child.stderr.on("data", (chunk) => log(service, index, chunk));

  child.on("error", (error) => {
    children.delete(child);
    console.error(`[hips] Failed to start ${service.name}: ${error.message}`);
    stopAll();
    process.exitCode = 1;
  });

  child.on("exit", (code, signal) => {
    children.delete(child);

    if (shuttingDown) return;

    if (code !== 0) {
      console.error(`[hips] ${service.name} stopped with code ${code || signal}. Stopping the rest.`);
      stopAll();
      process.exitCode = code || 1;
    }
  });
});

process.on("SIGINT", () => {
  console.log("\n[hips] Stopping all services...");
  stopAll("SIGINT");
});

process.on("SIGTERM", () => stopAll("SIGTERM"));
