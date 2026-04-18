export const PORTAL_URLS = {
  PUBLIC: import.meta.env.VITE_PUBLIC_PORTAL_URL || "http://localhost:5173",
  PATIENT: import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5174",
  STAFF: import.meta.env.VITE_STAFF_PORTAL_URL || "http://localhost:5175",
  ADMIN: import.meta.env.VITE_ADMIN_PORTAL_URL || "http://localhost:5176",
  GOV: import.meta.env.VITE_GOV_PORTAL_URL || "http://localhost:5177",
  SSO: import.meta.env.VITE_SSO_PORTAL_URL || import.meta.env.VITE_SSO_URL || "http://localhost:5178",
};

export function attachAccessToken(url, accessToken) {
  if (!url || !accessToken) return url;

  const nextUrl = new URL(url);
  const hashParams = new URLSearchParams(nextUrl.hash.startsWith("#") ? nextUrl.hash.slice(1) : nextUrl.hash);
  hashParams.set("accessToken", accessToken);
  nextUrl.hash = hashParams.toString();
  return nextUrl.toString();
}

export function resolveInternalDestination(returnTo, fallbackUrl) {
  const candidate = String(returnTo || "").trim();
  if (!candidate) return fallbackUrl;

  try {
    const target = new URL(candidate);
    const fallback = new URL(fallbackUrl);
    const allowedOrigins = [PORTAL_URLS.STAFF, PORTAL_URLS.ADMIN, PORTAL_URLS.GOV, PORTAL_URLS.SSO].map((url) => new URL(url).origin);
    if (!allowedOrigins.includes(target.origin)) {
      return fallbackUrl;
    }
    if (target.origin !== fallback.origin) {
      return fallbackUrl;
    }
    return target.toString();
  } catch {
    return fallbackUrl;
  }
}
