export const PORTAL_URLS = {
  PUBLIC: import.meta.env.VITE_PUBLIC_PORTAL_URL || "http://localhost:5173",
  PATIENT: import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5174",
  STAFF: import.meta.env.VITE_STAFF_PORTAL_URL || "http://localhost:5175",
  ADMIN: import.meta.env.VITE_ADMIN_PORTAL_URL || "http://localhost:5176",
  GOV: import.meta.env.VITE_GOV_PORTAL_URL || "http://localhost:5177",
  SSO: import.meta.env.VITE_SSO_PORTAL_URL || import.meta.env.VITE_SSO_URL || "http://localhost:5178",
};

function attachAccessToken(url, accessToken) {
  if (!url || !accessToken) return url;

  const nextUrl = new URL(url);
  const hashParams = new URLSearchParams(nextUrl.hash.startsWith("#") ? nextUrl.hash.slice(1) : nextUrl.hash);
  hashParams.set("accessToken", accessToken);
  nextUrl.hash = hashParams.toString();
  return nextUrl.toString();
}

export function redirectToInternalSso() {
  const current = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  const url = new URL("/login", PORTAL_URLS.SSO);
  url.searchParams.set("returnTo", current);
  window.location.href = url.toString();
}

export function redirectToRolePortal(user, accessToken = "") {
  const destination = PORTAL_URLS[user?.role] || PORTAL_URLS.SSO;
  window.location.href = attachAccessToken(destination, accessToken);
}
