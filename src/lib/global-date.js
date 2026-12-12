/*
 * The admin panel's global date range: picked in the top bar (or on any page's own date filter) and remembered
 * in a cookie, so every page that filters by date opens on the same range. Pages filter by the `from` / `to`
 * query params (YYYY-MM-DD, IST days, inclusive); proxy.js adds them from this cookie when a page is opened
 * without them (see globalDateRedirect).
 */

export const GLOBAL_DATE_COOKIE = "ba_date_range";
export const GLOBAL_DATE_EVENT = "ba:global-date";
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AGE = 30 * 86400;

/** "2026-12-01_2026-12-12" -> { from, to }, or null. */
export function parseGlobalDate(value) {
  const [from, to] = String(value ?? "").split("_");
  return YMD.test(from ?? "") && YMD.test(to ?? "") && from <= to ? { from, to } : null;
}

export const serializeGlobalDate = (range) => (range ? `${range.from}_${range.to}` : "");

/** Browser only: the remembered range, or null. */
export function readGlobalDate() {
  if (typeof document === "undefined") return null;
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${GLOBAL_DATE_COOKIE}=`));
  return parseGlobalDate(hit ? decodeURIComponent(hit.slice(GLOBAL_DATE_COOKIE.length + 1)) : "");
}

/** Browser only: remember (or with null, forget) the range and tell the top bar. */
export function writeGlobalDate(range) {
  if (typeof document === "undefined") return;
  const valid = range ? parseGlobalDate(serializeGlobalDate(range)) : null;
  document.cookie = valid
    ? `${GLOBAL_DATE_COOKIE}=${encodeURIComponent(serializeGlobalDate(valid))}; path=/; max-age=${MAX_AGE}; samesite=lax`
    : `${GLOBAL_DATE_COOKIE}=; path=/; max-age=0; samesite=lax`;
  window.dispatchEvent(new Event(GLOBAL_DATE_EVENT));
}

/* Pages the proxy leaves alone: login, forms that create / edit, and pages opened with their own date choice. */
const SKIP_PATH = /^\/admin\/(login|logout)(\/|$)|\/(new|edit|print|label|invoice)(\/|$)/;
const OWN_DATE_PARAMS = ["from", "to", "range", "preset", "fy", "season", "cycle"];

/**
 * proxy.js: the URL to redirect a page request to so it opens on the global range, or null.
 * Applied only when the page is opened without any date choice of its own, and not when it is reloaded from
 * itself (same path in Referer), so clearing a page's date filter on that page sticks.
 */
export function globalDateRedirect(request, cookieValue) {
  const range = parseGlobalDate(cookieValue);
  if (!range || request.method !== "GET") return null;
  const url = request.nextUrl;
  if (SKIP_PATH.test(url.pathname) || url.pathname === "/admin") return null;
  // detail pages (/admin/orders/BA123, /admin/crm/leads/42) show one record: no date filter
  if (/\d/.test(url.pathname.split("/").pop() ?? "")) return null;
  if (OWN_DATE_PARAMS.some((k) => url.searchParams.has(k))) return null;
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const from = new URL(referer);
      if (from.origin === url.origin && from.pathname === url.pathname) return null;
    } catch {
      /* not a URL: apply */
    }
  }
  const next = url.clone();
  next.searchParams.set("from", range.from);
  next.searchParams.set("to", range.to);
  return next;
}
