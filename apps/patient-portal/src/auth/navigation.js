export const PORTAL_URLS = {
  PUBLIC: import.meta.env.VITE_PUBLIC_PORTAL_URL || "http://localhost:5173",
  PATIENT: import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5174",
  STAFF: import.meta.env.VITE_STAFF_PORTAL_URL || "http://localhost:5175",
  ADMIN: import.meta.env.VITE_ADMIN_PORTAL_URL || "http://localhost:5176",
  GOV: import.meta.env.VITE_GOV_PORTAL_URL || "http://localhost:5177",
  SSO: import.meta.env.VITE_SSO_PORTAL_URL || import.meta.env.VITE_SSO_URL || "http://localhost:5178",
};

export function buildPatientAuthUrl(nextPath = "/") {
  const nextUrl = new URL(nextPath, PORTAL_URLS.PATIENT);
  const url = new URL("/auth/login", PORTAL_URLS.PATIENT);
  url.searchParams.set("next", `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
  return url.toString();
}
