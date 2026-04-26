export const PORTAL_URLS = {
  PUBLIC: import.meta.env.VITE_PUBLIC_PORTAL_URL || "http://localhost:5173",
  PATIENT: import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5174",
  STAFF: import.meta.env.VITE_STAFF_PORTAL_URL || "http://localhost:5175",
  ADMIN: import.meta.env.VITE_ADMIN_PORTAL_URL || "http://localhost:5176",
  GOV: import.meta.env.VITE_GOV_PORTAL_URL || "http://localhost:5177",
  SSO: import.meta.env.VITE_SSO_PORTAL_URL || import.meta.env.VITE_SSO_URL || "http://localhost:5178",
};

export function buildPatientPortalUrl(path = "/") {
  return new URL(path, PORTAL_URLS.PATIENT).toString();
}

export function buildPatientLoginUrl(path = "/") {
  const nextUrl = new URL(path, PORTAL_URLS.PATIENT);
  const url = new URL("/auth/login", PORTAL_URLS.PATIENT);
  url.searchParams.set("next", `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
  return url.toString();
}

export function attachAccessToken(url, accessToken) {
  if (!url || !accessToken) return url;

  const nextUrl = new URL(url);
  const hashParams = new URLSearchParams(nextUrl.hash.startsWith("#") ? nextUrl.hash.slice(1) : nextUrl.hash);
  hashParams.set("accessToken", accessToken);
  nextUrl.hash = hashParams.toString();
  return nextUrl.toString();
}

export function redirectToRolePortal(user, returnTo = "") {
  const url = PORTAL_URLS[user?.role] || PORTAL_URLS.PUBLIC;

  if (!returnTo) {
    window.location.href = url;
    return;
  }

  const nextUrl = new URL(url);
  nextUrl.searchParams.set("returnTo", returnTo);
  window.location.href = nextUrl.toString();
}
