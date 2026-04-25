const TOKEN_KEY = "hips_internal_access_token";

export function getStoredAccessToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function storeAccessToken(token) {
  if (!token) return;

  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore storage failures and allow cookie auth to continue when available.
  }
}

export function clearStoredAccessToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage failures during logout/cleanup.
  }
}

export function consumeAccessTokenFromHash() {
  try {
    const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
    if (!hash) return "";

    const hashParams = new URLSearchParams(hash);
    const token = hashParams.get("accessToken") || "";
    if (!token) return "";

    storeAccessToken(token);
    hashParams.delete("accessToken");

    const nextHash = hashParams.toString();
    const nextUrl = `${window.location.pathname}${window.location.search}${nextHash ? `#${nextHash}` : ""}`;
    window.history.replaceState({}, document.title, nextUrl);

    return token;
  } catch {
    return "";
  }
}
