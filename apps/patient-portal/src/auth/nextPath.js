export function normalizeNextPath(nextPath, fallback = "/") {
  const rawValue = String(nextPath || "").trim();
  if (!rawValue.startsWith("/")) {
    return fallback;
  }

  if (rawValue.startsWith("//")) {
    return fallback;
  }

  return rawValue || fallback;
}
