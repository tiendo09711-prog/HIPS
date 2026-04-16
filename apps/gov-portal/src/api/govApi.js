import { getStoredAccessToken } from "../auth/tokenStorage.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";
const TENANT_ID = import.meta.env.VITE_TENANT_ID || "";

function buildUrl(path, params = {}) {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (TENANT_ID && !url.searchParams.get("tenantId")) {
    url.searchParams.set("tenantId", TENANT_ID);
  }
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
}

async function request(path, options = {}, query = {}) {
  const accessToken = getStoredAccessToken();
  const response = await fetch(buildUrl(path, query), {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "x-auth-scope": "internal",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

function me() {
  return request("/auth/me");
}

function logout() {
  return request("/auth/logout", {
    method: "POST",
  });
}

function getTenantSettings() {
  return request("/public/settings");
}

function getDashboard() {
  return request("/gov/dashboard");
}

function getReports(params = {}) {
  return request("/gov/reports", {}, params);
}

function generateReport(payload = {}) {
  return request("/gov/reports/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function getEpidemicSignals(params = {}) {
  return request("/gov/epidemic-signals", {}, params);
}

function getExportSummary(params = {}) {
  return request("/gov/export-summary", {}, params);
}

function getAuditLogs(params = {}) {
  return request("/gov/audit-logs", {}, params);
}

function sendExportDataset(dataset) {
  return request(`/gov/exports/${dataset}/send`, {
    method: "POST",
  });
}

function retrySyncLog(id) {
  return request(`/gov/sync/${id}/retry`, {
    method: "POST",
  });
}

function getExportDownloadUrl(dataset) {
  return buildUrl(`/gov/exports/${dataset}`);
}

export const govApi = {
  me,
  logout,
  getTenantSettings,
  getDashboard,
  getReports,
  generateReport,
  getEpidemicSignals,
  getExportSummary,
  getAuditLogs,
  sendExportDataset,
  retrySyncLog,
  getExportDownloadUrl,
};
