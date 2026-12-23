/*
 * The admin panel's global date range: picked in the top bar (or on any page's own date filter) and remembered
 * in a cookie, so every page that filters by date opens on the same range. Pages filter by the `from` / `to`
 * query params (YYYY-MM-DD, IST days, inclusive); proxy.js adds them from this cookie when a page is opened
 * without them (see globalDateRedirect).
 *
 * The cookie holds either a rolling choice ("today", "7d", "mtd"… stored as "preset:today"), worked out again
 * every day so "Today" is always today, or a fixed custom range ("2026-11-01_2026-11-13"), which is kept only
 * until midnight (IST) so an old day never stays stuck on the pages. A range that equals a quick pick when it is
 * chosen (typing today's date = Today) is stored as that quick pick.
 */

// v2: rolling quick picks; the old "ba_date_range" cookie held fixed days for 30 days and is ignored
export const GLOBAL_DATE_COOKIE = "ba_date";
export const GLOBAL_DATE_EVENT = "ba:global-date";
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AGE = 30 * 86400;
const PRESET = "preset:";

const pad = (n) => String(n).padStart(2, "0");
const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const shift = (ymd, days) => new Date(Date.parse(`${ymd}T00:00:00Z`) + days * 86400e3).toISOString().slice(0, 10);
const monthEnd = (y, m) => `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;

/** The quick picks of the date boxes, worked out for today (same as date-range-picker's defaultDatePresets). */
function presetRange(key) {
  const today = istToday();
  const [y, m] = today.split("-").map(Number);
  const [py, pm] = m === 1 ? [y - 1, 12] : [y, m - 1];
  switch (key) {
    case "today": return { from: today, to: today };
    case "yesterday": return { from: shift(today, -1), to: shift(today, -1) };
    case "7d": return { from: shift(today, -6), to: today };
    case "30d": return { from: shift(today, -29), to: today };
    case "mtd": return { from: `${y}-${pad(m)}-01`, to: today };
    case "prev-month": return { from: `${py}-${pad(pm)}-01`, to: monthEnd(py, pm) };
    case "ytd": return { from: `${y}-01-01`, to: today };
    case "prev-year": return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    default: return null;
  }
}
const PRESET_KEYS = ["today", "yesterday", "7d", "30d", "mtd", "prev-month", "ytd", "prev-year"];

/** "2026-12-01_2026-12-12" or "preset:7d" -> { from, to }, or null. */
export function parseGlobalDate(value) {
  const text = String(value ?? "");
  if (text.startsWith(PRESET)) return presetRange(text.slice(PRESET.length));
  const [from, to] = text.split("_");
  return YMD.test(from ?? "") && YMD.test(to ?? "") && from <= to ? { from, to } : null;
}

export const serializeGlobalDate = (range) => (range ? `${range.from}_${range.to}` : "");

/** How a range is remembered: the quick pick it equals today ("preset:today"), else its fixed days. */
function cookieValue(range) {
  const key = PRESET_KEYS.find((k) => serializeGlobalDate(presetRange(k)) === serializeGlobalDate(range));
  return key ? `${PRESET}${key}` : serializeGlobalDate(range);
}
/** Seconds left until midnight IST: a fixed custom range is kept for the rest of the day only. */
const untilMidnight = () => Math.max(60, Math.round((Date.parse(`${shift(istToday(), 1)}T00:00:00+05:30`) - Date.now()) / 1000));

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
  const value = valid ? cookieValue(valid) : "";
  document.cookie = valid
    ? `${GLOBAL_DATE_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${value.startsWith(PRESET) ? MAX_AGE : untilMidnight()}; samesite=lax`
    : `${GLOBAL_DATE_COOKIE}=; path=/; max-age=0; samesite=lax`;
  window.dispatchEvent(new Event(GLOBAL_DATE_EVENT));
}

/* Pages the proxy leaves alone: login, forms that create / edit, and pages opened with their own date choice. */
// Razorpay payments: its own date (rzp_from / rzp_to), not remembered, so Clear and a reload go back to the API default
const SKIP_PATH = /^\/admin\/(login|logout|sales\/razorpay-payments)(\/|$)|\/(new|edit|print|label|invoice)(\/|$)/;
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
  // Path only: behind the host's proxy the app sees its own origin as an internal address (http://…:3000), so an
  // origin check never matched and clearing the date was redirected straight back to the remembered range.
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      if (new URL(referer).pathname === url.pathname) return null;
    } catch {
      /* not a URL: apply */
    }
  }
  const next = url.clone();
  next.searchParams.set("from", range.from);
  next.searchParams.set("to", range.to);
  return next;
}
