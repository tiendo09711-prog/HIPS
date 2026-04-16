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
      "x-auth-scope": "patient",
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
  return request("/auth/patient/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
}

export function getTenantSettings() {
  return request("/public/settings");
}

export function register(payload) {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function requestOtp(payload) {
  return request("/auth/otp/request", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function verifyOtp(payload) {
  return request("/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function checkUsernameAvailability(username) {
  return request(`/auth/username-availability?username=${encodeURIComponent(username)}`);
}

export function checkRegistrationAvailability({ email, phone, identityNo, username }) {
  const params = new URLSearchParams({
    email: String(email || ""),
    phone: String(phone || ""),
    identityNo: String(identityNo || ""),
    username: String(username || ""),
  });
  return request(`/auth/registration-availability?${params.toString()}`);
}

export function resetPassword(payload) {
  return request("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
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
