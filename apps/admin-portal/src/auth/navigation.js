export const PORTAL_URLS = {
  PUBLIC: import.meta.env.VITE_PUBLIC_PORTAL_URL || "http://localhost:5173",
  PATIENT: import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5174",
  STAFF: import.meta.env.VITE_STAFF_PORTAL_URL || "http://localhost:5175",
  ADMIN: import.meta.env.VITE_ADMIN_PORTAL_URL || "http://localhost:5176",
  GOV: import.meta.env.VITE_GOV_PORTAL_URL || "http://localhost:5177",
};

export function redirectToPublicLogin() {
  const current = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  const url = new URL(`${PORTAL_URLS.PUBLIC}/login`);
  url.searchParams.set("returnTo", current);
  window.location.href = url.toString();
}

export function redirectToRolePortal(user) {
  window.location.href = PORTAL_URLS[user?.role] || PORTAL_URLS.PUBLIC;
}