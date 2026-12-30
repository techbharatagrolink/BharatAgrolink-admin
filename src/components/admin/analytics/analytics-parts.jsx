import { Suspense } from "react";
import { Lightbulb } from "lucide-react";
import { LinkTabs, Notice, PageHeader } from "@/components/ui/page";
import { ApiUnavailable, PermissionDenied } from "@/components/ui/states";
import { AnalyticsRange, LiveRefresh } from "./analytics-controls";
import { requireAdmin } from "@/lib/auth/session";
import { ANALYTICS_TEAM_SCREENS, analyticsAccess, canExport } from "@/lib/auth/permissions";
import { formatDate, formatDateTime } from "@/lib/format";

/**
 * Shared pieces of the Behaviour Analytics screens (Phase 3, /admin/analytics API).
 * Every screen: permission "analytics" (menu link behaviour_analytics.php), the same section tabs, and for
 * date-based screens the shared date filter (?from&to, carried along by every tab).
 */

export const ANALYTICS_SCREENS = [
  { value: "overview", href: "/admin/analytics", label: "Overview" },
  { value: "visitors", href: "/admin/analytics/visitors", label: "Visitor Journey" },
  { value: "funnel", href: "/admin/analytics/funnel", label: "Conversion Funnel" },
  { value: "products", href: "/admin/analytics/products", label: "Product Performance" },
  { value: "customers", href: "/admin/analytics/customers", label: "Customer Segments" },
  { value: "retention", href: "/admin/analytics/retention", label: "Customer Retention" },
  { value: "recommendations", href: "/admin/analytics/recommendations", label: "Recommendations" },
  { value: "predictions", href: "/admin/analytics/predictions", label: "AI Predictions" },
  { value: "offers", href: "/admin/analytics/offers", label: "Welcome Offer" },
];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const PLATFORM_OPTIONS = [
  { value: "all", label: "All Platforms" },
  { value: "web", label: "Website" },
  { value: "android", label: "Android App" },
];

/** The ?platform=web|android of a page, if set. */
export function platformParam(sp) {
  return sp?.platform === "web" || sp?.platform === "android" ? sp.platform : undefined;
}

/** The ?from&to of a page, only when both look like dates (the API validates and clamps the rest). */
export function rangeParams(sp) {
  return { from: DAY.test(sp?.from ?? "") ? sp.from : undefined, to: DAY.test(sp?.to ?? "") ? sp.to : undefined };
}

/**
 * Permission gate + header + tabs. Render `denied` when it is set. Full access (the Behaviour Analytics permission)
 * opens every screen; the Sales and Operations teams (by role) open Overview, Visitor Journey and AI Predictions only,
 * and only those tabs are shown. `access` ({ full, sales, operations, team }) is returned for the screen.
 */
export async function analyticsPage({ screen, title, description, searchParams, range = true }) {
  const user = await requireAdmin();
  const access = analyticsAccess(user);
  const allowed = access.full || (access.any && ANALYTICS_TEAM_SCREENS.includes(screen));
  if (!allowed)
    return {
      user,
      denied: (
        <>
          <PageHeader title={title} />
          <PermissionDenied module="Behaviour Analytics" />
        </>
      ),
    };
  const keep = new URLSearchParams();
  const r = rangeParams(searchParams);
  if (r.from) keep.set("from", r.from);
  if (r.to) keep.set("to", r.to);
  const plat = platformParam(searchParams);
  if (plat) keep.set("platform", plat);
  const suffix = keep.size ? `?${keep.toString()}` : "";
  const screens = access.full ? ANALYTICS_SCREENS : ANALYTICS_SCREENS.filter((s) => ANALYTICS_TEAM_SCREENS.includes(s.value));
  return {
    user,
    access,
    denied: null,
    exportable: canExport(user),
    header: (rangeData) => (
      <>
        <PageHeader
          title={title}
          description={description}
          actions={
            range ? (
              <Suspense fallback={null}>
                <AnalyticsRange range={rangeData} />
              </Suspense>
            ) : null
          }
        />
        <LinkTabs active={screen} tabs={screens.map((s) => ({ ...s, href: `${s.href}${suffix}` }))} />
        {/* New visits, orders and customers show up without reloading: the page refetches every 30 s while open. */}
        <LiveRefresh renderedAt={new Date().toISOString()} />
      </>
    ),
  };
}

/** API error, or the "tables not created yet" state. Returns null when the data is usable. */
export function AnalyticsLoadState({ result, what }) {
  if (result.error) return <ApiUnavailable error={result.error} what={what} />;
  if (result.data?.setUp === false)
    return (
      <Notice tone="warning" title="Setup pending">
        {result.data.reason} Once the database migrations have been run and the analytics jobs have run once, this screen fills in automatically.
      </Notice>
    );
  return null;
}

export function RangeNote({ range }) {
  if (!range) return null;
  return (
    <p className="mb-3 text-xs text-ink-muted">
      {formatDate(range.from)} – {formatDate(range.to)} ({range.days} days)
      {range.comparison ? `, compared with ${formatDate(range.comparison.from)} – ${formatDate(range.comparison.to)}` : ""}.
    </p>
  );
}

/**
 * When the selected period starts before website tracking began, says so: visitor / session / page-view figures
 * exist only from that day, while order figures cover the whole period. Nothing when the period is fully tracked.
 * `what` names the figures on this screen that come from tracking.
 * `since` undefined means the API did not report it (an API version without trackingSince): then nothing is said,
 * rather than wrongly "no visits yet". Only an explicit null means nothing has been tracked.
 */
export function TrackingNote({ range, since, what = "Visitor, session and page-view figures" }) {
  if (!range || since === undefined) return null;
  if (since && range.from >= since) return null;
  return (
    <Notice tone="info" className="mb-3">
      {since
        ? `Website visitor tracking started on ${formatDate(since)}. ${what} are available from that date; order figures cover the whole selected period.`
        : `Website visitor tracking has not recorded any visits yet. ${what} will appear here as visitors use the website; order figures are already available.`}
    </Notice>
  );
}

/** "Last updated" line from the analytics job runs. */
export function ComputedNote({ computed, jobs }) {
  const parts = (jobs ?? []).map((j) => (computed?.[j.key]?.at ? `${j.label} ${formatDateTime(computed[j.key].at)}` : null)).filter(Boolean);
  if (!parts.length) return null;
  return <p className="mt-3 text-xs text-ink-muted">Last updated: {parts.join(" · ")}.</p>;
}

/**
 * Axis titles around a chart: `y` runs up the left side, `x` sits under the chart. The chart itself is unchanged
 * (the shared chart components draw the tick values; this adds what the axes measure).
 */
export function AxisFrame({ x, y, children }) {
  return (
    <figure className="m-0">
      <div className="flex items-stretch">
        <div className="relative w-6 shrink-0" aria-hidden>
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-micro font-semibold tracking-wide text-ink-soft">{y}</span>
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <figcaption className="mt-1 pl-6 text-center text-micro font-semibold tracking-wide text-ink-soft">{x}</figcaption>
      <span className="sr-only">
        Vertical axis: {y}. Horizontal axis: {x}.
      </span>
    </figure>
  );
}

/** A one-line "Suggested action" under a table or chart. */
export function Tip({ children }) {
  return (
    <p className="flex items-start gap-1.5 border-t border-line bg-surface-muted/50 px-4 py-2 text-xs leading-relaxed text-ink-soft">
      <Lightbulb className="mt-px size-3.5 shrink-0 text-warning-ink" aria-hidden />
      <span>
        <span className="font-medium text-ink">Suggested action:</span> {children}
      </span>
    </p>
  );
}

// ---- Display names (same terms as the rest of the admin panel) ----

/** Issue types the API reports, and a suggested action for each. */
export const ISSUE_LABELS = {
  pincode_not_serviceable: "Pincode Not Serviceable",
  pincode_not_found: "Invalid Pincode",
  login_failed: "Login / OTP Verification Failed",
  otp_failed: "OTP Send Failed",
  payment_failed: "Payment Failed",
  order_place_failed: "Order Placement Failed",
  coupon_failed: "Coupon Rejected",
  out_of_stock: "Out-of-Stock Product Viewed",
  variant_unavailable: "Pack Size Unavailable",
  items_unavailable: "Items Unavailable at Checkout",
  cart_failed: "Cart Action Failed",
};

export const ISSUE_TIPS = {
  pincode_not_serviceable: "Review courier coverage for the most requested pincodes.",
  pincode_not_found: "Check address-form validation; customers may be mistyping pincodes.",
  login_failed: "Check OTP delivery time and the SMS provider if this is high.",
  otp_failed: "Check the SMS provider balance and configuration.",
  payment_failed: "Review failure reasons in Razorpay; offer UPI / COD as an alternative.",
  order_place_failed: "Share the error codes with the tech team.",
  coupon_failed: "Verify coupon validity dates, minimum order value and usage limits.",
  out_of_stock: "Prioritise restocking these products; demand exists.",
  variant_unavailable: "Restock the most requested pack sizes.",
  items_unavailable: "Increase buffer stock for these items.",
  cart_failed: "Share the error codes with the tech team.",
};

export const EVENT_LABELS = {
  session_start: "Session Start",
  page_view: "Page View",
  search: "Search",
  search_zero_results: "Zero-Result Search",
  select_search_suggestion: "Search Suggestion Selected",
  view_item_list: "Product List View",
  select_item: "Product Click",
  view_item: "Product View",
  out_of_stock_view: "Out-of-Stock View",
  variant_unavailable: "Pack Size Unavailable",
  add_to_wishlist: "Add to Wishlist",
  remove_from_wishlist: "Remove from Wishlist",
  wishlist_login_required: "Wishlist (Login Required)",
  add_to_cart: "Add to Cart",
  remove_from_cart: "Remove from Cart",
  cart_action_failed: "Cart Action Failed",
  view_cart: "Cart View",
  begin_checkout: "Checkout Started",
  payment_method_selected: "Payment Method Changed",
  add_payment_info: "Payment Attempted",
  pincode_check: "Pincode Check",
  checkout_items_unavailable: "Items Unavailable at Checkout",
  coupon_applied: "Coupon Applied",
  coupon_failed: "Coupon Rejected",
  payment_failed: "Payment Failed",
  payment_dismissed: "Payment Window Closed",
  order_place_failed: "Order Placement Failed",
  purchase: "Order Placed",
  login_otp_requested: "OTP Requested",
  login_otp_failed: "OTP Send Failed",
  login_failed: "Login Failed",
  login: "Login",
  sign_up: "Sign Up",
  logout: "Logout",
  register_prompt_shown: "Register Prompt Shown",
  register_prompt_converted: "Register Prompt Converted",
  banner_click: "Banner Click",
  contact_click: "WhatsApp / Call Click",
  assistant_open: "AI Assistant Opened",
  crop_doctor_open: "Crop Doctor Opened",
};

export const PAGE_LABELS = {
  home: "Home",
  product: "Product Detail",
  category: "Category / Search Listing",
  brand: "Brand",
  checkout: "Cart & Checkout",
  orders: "Orders / Track Order",
  blog: "Blog",
  account: "Account & Wishlist",
  login: "Login",
  other: "Other",
};

export const DEVICE_LABELS = { mobile: "Mobile", desktop: "Desktop", mobile_app: "Mobile App", unknown: "Unknown" };

/** Traffic source display name: UTM source, else referring domain, else Direct. */
export function sourceLabel(source) {
  const s = String(source ?? "").toLowerCase();
  if (!s || s === "direct") return "Direct";
  if (s.includes("google")) return "Google";
  if (s.includes("facebook") || s === "fb") return "Meta";
  if (s.includes("instagram")) return "Instagram";
  if (s.includes("whatsapp") || s.includes("wa.me")) return "WhatsApp";
  if (s.includes("youtube")) return "YouTube";
  if (s.includes("bharatagrolink")) return "Internal (own site / app)";
  return source;
}

/**
 * A visitor's / visit's traffic source as the API worked it out (`origin`): "Google Ads", "Google Search",
 * "Meta Ads", "Instagram (free post / page)", "Direct"… Older API answers without it fall back to sourceLabel.
 */
export function originLabel(row) {
  return row?.origin?.label || sourceLabel(row?.source);
}

const PAID_CHANNELS = new Set(["paid_search", "paid_social", "paid_other"]);

/** The traffic source cell: paid ads stand out; hovering says how it was worked out. */
export function TrafficSource({ row, campaign }) {
  const o = row?.origin;
  const label = originLabel(row);
  const paid = PAID_CHANNELS.has(o?.channel);
  const camp = campaign ?? o?.campaign;
  return (
    <span className="block min-w-0" title={o?.how || undefined}>
      <span className={paid ? "font-medium text-warning-ink" : "text-ink"}>{label}</span>
      {camp && <span className="block truncate text-micro text-ink-muted">{camp}</span>}
    </span>
  );
}

/** "Aurangabad, Maharashtra – 431001" from a location the API returned (city / district / state / pincode). */
export function locationText(l) {
  if (!l) return null;
  const parts = [l.city, l.district && l.district.toLowerCase() !== String(l.city ?? "").toLowerCase() ? l.district : null, l.state, l.country && l.country !== "IN" ? l.country : null].filter(Boolean);
  const place = parts.map((p) => String(p).replace(/\b\w+/g, (w) => (w === w.toUpperCase() && w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w))).join(", ");
  return [place, l.pincode].filter(Boolean).join(" – ") || null;
}

/** Location with where it came from (delivery address, pincode checked, internet connection). */
export function LocationCell({ location }) {
  const text = locationText(location);
  if (!text) return <span className="text-ink-muted">Not available</span>;
  return (
    <span className="block min-w-0">
      <span className="block truncate text-ink">{text}</span>
      <span className="block truncate text-micro text-ink-muted">{location.source}</span>
    </span>
  );
}
