export function isAllowedRefreshRequest(headers: Headers, requestOrigin: string): boolean {
  const site = headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  if (site === "same-origin") return true;
  const origin = headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(requestOrigin).origin;
  } catch {
    return false;
  }
}
