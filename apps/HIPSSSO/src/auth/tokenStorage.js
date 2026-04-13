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
