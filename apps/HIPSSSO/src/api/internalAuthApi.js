import { getStoredAccessToken } from "../auth/tokenStorage.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";
const TENANT_ID = import.meta.env.VITE_TENANT_ID || "";

function buildUrl(path) {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (TENANT_ID && !url.searchParams.get("tenantId")) {
    url.searchParams.set("tenantId", TENANT_ID);
  }
  return url.toString();
}

async function request(path, options = {}, withAuth = false) {
  const accessToken = withAuth ? getStoredAccessToken() : "";
  const response = await fetch(buildUrl(path), {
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
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export function login(identifier, password) {
  return request("/auth/internal/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
}

export function getTenantSettings() {
  return request("/public/settings");
}

export function me() {
  return request("/auth/me", {}, true);
}

export function logout() {
  return request(
    "/auth/logout",
    {
      method: "POST",
    },
    true
  );
}
