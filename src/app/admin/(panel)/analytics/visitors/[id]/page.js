import Link from "next/link";
import { ArrowLeft, CalendarClock, ChevronRight, ExternalLink, Eye, MapPin, MousePointerClick, Phone, Route, Search, ShoppingCart, UserRound } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { storefrontUrl } from "@/lib/site";
import { formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/format";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { ExportBar } from "@/components/data-table/export-button";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { JourneyVisits } from "./journey-visits";
import { DashboardTabs } from "@/components/admin/ops-sla/dashboard-tabs";
import { AnalyticsLoadState, DEVICE_LABELS, EVENT_LABELS, PAGE_LABELS, Tip, TrafficSource, analyticsPage, locationText, originLabel } from "@/components/admin/analytics/analytics-parts";


/** "04:14 pm · " (India time), or "" without a time. */
const TIME = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
const timeOfDay = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? `${TIME.format(d)} · ` : "";
};

export const metadata = { title: "Visitor Journey" };

const SEGMENT_LABELS = { champion: "Champions", loyal: "Loyal", new: "New", repeat: "Repeat", one_time: "One-time", at_risk: "At Risk", dormant: "Dormant", browser: "Browsers" };
const SEGMENT_TONES = { champion: "success", loyal: "success", new: "info", repeat: "info", one_time: "neutral", at_risk: "warning", dormant: "danger", browser: "neutral" };
const LIFECYCLE = { placed: "Placed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", return: "Return Requested", rto: "RTO", refunded: "Refunded" };
const LIFECYCLE_TONES = { delivered: "success", placed: "info", shipped: "info", cancelled: "danger", rto: "danger", return: "warning", refunded: "warning" };

/** Colour of an action: orders green, problems red, cart / checkout amber, searches blue, the rest grey. */
function toneOf(event) {
  if (event === "purchase" || event === "login" || event === "sign_up" || event === "coupon_applied") return "success";
  if (/failed|zero_results|unavailable|out_of_stock|dismissed/.test(event)) return "danger";
  if (/cart|checkout|payment|wishlist/.test(event)) return "warning";
  if (/search/.test(event)) return "info";
  return "neutral";
}

/** Filter groups of an action (the journey's "Products / Searches / Cart & Checkout / Orders / Problems / Pages" buttons). */
function kindsOf(e) {
  const k = [];
  if (/item|wishlist|out_of_stock|variant/.test(e.event)) k.push("products");
  if (/search/.test(e.event)) k.push("searches");
  if (/cart|checkout|payment|coupon|pincode/.test(e.event)) k.push("cart");
  if (e.event === "purchase") k.push("orders");
  if (/failed|zero_results|unavailable|out_of_stock|dismissed/.test(e.event) || e.resultsCount === 0) k.push("problems");
  if (e.event === "page_view") k.push("pages");
  return k;
}

const time = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }) : "—");
const duration = (a, b) => {
  const s = Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
};

/** One line of detail for an action: product, search term, page, pincode, coupon, error, order. */
function detailText(e) {
  const parts = [];
  if (e.productName) parts.push(e.quantity ? `${e.productName} × ${e.quantity}` : e.productName);
  if (e.searchTerm) parts.push(`“${e.searchTerm}”${e.resultsCount != null ? ` · ${e.resultsCount} results` : ""}`);
  if (e.pincode) parts.push(`Pincode ${e.pincode}${e.result ? ` · ${String(e.result).replace(/_/g, " ")}` : ""}`);
  if (e.coupon) parts.push(`Coupon ${e.coupon}`);
  if (e.paymentType) parts.push(`Payment: ${e.paymentType}`);
  if (e.orderId) parts.push(`Order ${e.orderId}`);
  if (e.errorCode || e.reason) parts.push(`Reason: ${e.reason || e.errorCode}`);
  if (e.channel) parts.push(e.channel === "whatsapp" ? "WhatsApp" : "Call");
  if (e.value) parts.push(formatINR(e.value));
  if (!parts.length && e.page) parts.push(`${PAGE_LABELS[e.pageType] ?? "Page"} · ${e.page}`);
  return parts.join(" · ");
}

const SITE = storefrontUrl.replace(/\/+$/, "");

/** Where a step leads: the order, the product (admin), the search or the page on the website. */
function stepHref(e) {
  if (e.orderId) return { href: `/admin/orders/${encodeURIComponent(e.orderId)}`, label: "Open order", external: false };
  if (e.productId) return { href: `/admin/products/${encodeURIComponent(e.productId)}`, label: "Open product", external: false };
  if (e.searchTerm) return { href: `${SITE}/products?q=${encodeURIComponent(e.searchTerm)}`, label: "See search on website", external: true };
  if (e.event === "page_view" && e.page && e.page.startsWith("/")) return { href: `${SITE}${e.page}`, label: "Open page", external: true };
  return null;
}

function StepLink({ link, className, children, title }) {
  return link.external ? (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className} title={title}>
      {children}
    </a>
  ) : (
    <Link href={link.href} className={className} title={title}>
      {children}
    </Link>
  );
}

const short = (t, n = 28) => (t && t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** The key steps of one visit (landing page, searches, products, cart, checkout, payment, order), consecutive repeats merged. */
function journeySteps(events) {
  const steps = [];
  let landed = false;
  for (const e of events) {
    let label = null;
    let tone = "neutral";
    if (e.event === "page_view") {
      if (landed) continue;
      landed = true;
      label = `Landed: ${PAGE_LABELS[e.pageType] ?? "Page"}`;
    } else if (e.event === "search") {
      label = `Searched “${short(e.searchTerm, 20)}”${e.resultsCount === 0 ? " · no results" : ""}`;
      tone = e.resultsCount === 0 ? "danger" : "info";
    } else if (e.event === "view_item") label = `Viewed ${short(e.productName) ?? "product"}`;
    else if (e.event === "add_to_cart") [label, tone] = [`Added to cart: ${short(e.productName, 22) ?? "item"}`, "warning"];
    else if (e.event === "add_to_wishlist") label = `Wishlisted ${short(e.productName, 22) ?? ""}`;
    else if (e.event === "pincode_check") [label, tone] = [`Pincode ${e.pincode ?? ""}`, /not/.test(e.result ?? "") ? "danger" : "neutral"];
    else if (e.event === "begin_checkout") [label, tone] = ["Checkout", "warning"];
    else if (e.event === "add_payment_info") [label, tone] = ["Clicked Pay", "warning"];
    else if (e.event === "payment_failed") [label, tone] = ["Payment failed", "danger"];
    else if (e.event === "payment_dismissed") [label, tone] = ["Closed payment", "danger"];
    else if (e.event === "coupon_failed") [label, tone] = [`Coupon rejected`, "danger"];
    else if (e.event === "coupon_applied") [label, tone] = [`Coupon ${e.coupon ?? ""}`, "success"];
    else if (e.event === "login" || e.event === "sign_up") [label, tone] = [e.event === "login" ? "Logged in" : "Signed up", "success"];
    else if (e.event === "login_failed") [label, tone] = ["Login failed", "danger"];
    else if (e.event === "out_of_stock_view") [label, tone] = [`Out of stock: ${short(e.productName, 20) ?? ""}`, "danger"];
    else if (e.event === "contact_click") label = e.channel === "whatsapp" ? "WhatsApp" : "Called";
    else if (e.event === "purchase") [label, tone] = [`Ordered${e.orderId ? ` ${e.orderId}` : ""}`, "success"];
    if (!label) continue;
    const last = steps[steps.length - 1];
    if (last && last.label === label) {
      last.count += 1;
      continue;
    }
    steps.push({ key: e.eventId, label, tone, link: stepHref(e), count: 1, event: e.event, kinds: kindsOf(e) });
  }
  return steps;
}

/** Summary cards that open a filtered list of actions (?show=…). */
const SHOW = {
  products: { title: "Products Viewed", description: "Every product this visitor opened, newest first.", events: ["view_item"] },
  searches: { title: "Searches", description: "Every search this visitor made, with the number of results.", events: ["search", "search_zero_results"] },
  cart: { title: "Cart Adds & Orders", description: "Every item added to the cart and every order placed, newest first.", events: ["add_to_cart", "purchase"] },
};

/** One visitor's (or one customer's) complete journey. */
export default async function VisitorJourneyPage({ params, searchParams }) {
  const { id } = await params;
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "visitors", title: "Visitor Journey", description: "Each visit and every action, in the order it happened.", searchParams: sp, range: false });
  if (page.denied) return page.denied;

  const visitorKey = decodeURIComponent(id);
  const result = await loadAnalytics(page.user, `visitors/${encodeURIComponent(visitorKey)}`);
  const back = (
    <ButtonLink href="/admin/analytics/visitors" variant="ghost" size="sm" className="mb-3">
      <ArrowLeft className="size-4" aria-hidden />
      Back to all visitors
    </ButtonLink>
  );
  if (result.error?.status === 404)
    return (
      <>
        {page.header(null)}
        {back}
        <Notice tone="info" title="No activity found">
          No tracked website activity or orders for “{visitorKey}”.
        </Notice>
      </>
    );
  const blocked = AnalyticsLoadState({ result, what: "this visitor's journey" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {back}
        {blocked}
      </>
    );

  const { mode, customer, devices, summary, sessions, timeline, orders, location, locationSignals } = result.data;
  // ?visit=<session id>: that visit opens (the Visits table links here); otherwise the latest visit.
  // ?show=products|searches|cart: the summary card clicked; lists those actions under the cards.
  const show = SHOW[sp.show] ? sp.show : null;
  const selfHref = `/admin/analytics/visitors/${encodeURIComponent(visitorKey)}`;
  const visitHref = (sid) => (sid ? `${selfHref}?visit=${encodeURIComponent(sid)}#visit-${sid}` : undefined);
  const showHref = (key) => (show === key ? `${selfHref}#summary` : `${selfHref}?show=${key}#actions`);
  const visitNo = new Map(sessions.map((s, i) => [s.sessionId, sessions.length - i]));
  const shownEvents = show ? timeline.filter((e) => SHOW[show].events.includes(e.event)).sort((a, b) => String(b.at).localeCompare(String(a.at))) : [];
  const openVisit = typeof sp.visit === "string" && sessions.some((s) => s.sessionId === sp.visit) ? sp.visit : null;
  const title = customer?.name || (customer ? "Customer (name not set)" : "Anonymous Visitor");
  const bySession = new Map();
  for (const e of timeline) (bySession.get(e.sessionId) ?? bySession.set(e.sessionId, []).get(e.sessionId)).push(e);
  // Everything the interactive journey list shows, prepared here (labels, links, times) so the client part stays small.
  const journeyVisits = sessions.map((s, i) => {
    const events = bySession.get(s.sessionId) ?? [];
    const [label, tone] = s.ordered ? ["Ordered", "success"] : s.checkout ? ["Left at checkout", "danger"] : s.cartAdds ? ["Left with items in cart", "warning"] : ["Left after browsing", "neutral"];
    return {
      sessionId: s.sessionId,
      no: sessions.length - i,
      start: formatDateTime(s.start),
      duration: duration(s.start, s.end),
      source: originLabel(s),
      device: DEVICE_LABELS[s.device] ?? s.device ?? "",
      actions: formatNumber(s.actions),
      outcome: { label, tone },
      steps: journeySteps(events),
      events: events.map((e, k) => {
        const gapS = k ? Math.round((new Date(e.at) - new Date(events[k - 1].at)) / 1000) : 0;
        return {
          eventId: e.eventId,
          event: e.event,
          label: EVENT_LABELS[e.event] ?? e.event,
          detail: detailText(e) || null,
          time: time(e.at),
          gap: gapS > 0 ? `+${gapS < 60 ? `${gapS} s` : gapS < 3600 ? `${Math.floor(gapS / 60)} min` : `${Math.floor(gapS / 3600)} h`}` : null,
          tone: toneOf(e.event),
          kinds: kindsOf(e),
          link: stepHref(e),
        };
      }),
    };
  });
  const exportHeaders = ["Date & Time", "Visit", "Action", "Details", "Page", "Visitor ID"];
  const exportRows = timeline.map((e) => [formatDateTime(e.at), e.sessionId, EVENT_LABELS[e.event] ?? e.event, detailText(e), e.page ?? "", e.visitorId]);

  const initials = (customer?.name || (customer ? "C" : "V")).trim().slice(0, 1).toUpperCase();
  const profile = (
    <div className="mb-4 rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-bold", customer ? "bg-brand-50 text-brand-700" : "bg-neutral-bg text-ink-soft")} aria-hidden>
            {initials}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-semibold text-ink">{title}</h2>
              {/* Customer type (same rules as the Visitor Journey list): Guest when no account is linked. */}
              {customer?.customerType ? (
                <Badge tone={{ registered: "info", first_time: "info", repeat: "brand", loyal: "success" }[customer.customerType.key] ?? "neutral"}>{customer.customerType.label}</Badge>
              ) : (
                <Badge tone={customer ? "success" : "neutral"}>{customer ? "Customer" : "Guest"}</Badge>
              )}
              {customer?.segment && <Badge tone={SEGMENT_TONES[customer.segment]}>{SEGMENT_LABELS[customer.segment] ?? customer.segment}</Badge>}
              {customer?.rtoFlag && <Badge tone="danger">RTO risk (2+ RTO orders)</Badge>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
              {customer?.mobile && (
                <span className="inline-flex items-center gap-1.5" title={customer.mobileMasked ? "Full number visible to super admins" : undefined}>
                  <Phone className="size-4 text-sky-600" aria-hidden />
                  <span className="tabular font-medium text-ink">{customer.mobile}</span>
                </span>
              )}
              <span className="inline-flex min-w-0 items-center gap-1.5" title={location?.source}>
                <MapPin className="size-4 shrink-0 text-rose-600" aria-hidden />
                {locationText(location) ? <span className="truncate font-medium text-ink">{locationText(location)}</span> : <span className="text-ink-muted">Location not available</span>}
              </span>
              <span className="text-xs text-ink-muted">{mode === "customer" ? `All devices (${devices.length || 1})` : `Visitor ID ${result.data.id}`}</span>
            </div>
          </div>
        </div>
        {/* Phones: equal buttons, 2 per row (a lone last one fills its row). Larger screens: one row, right-aligned. */}
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end [&>a]:w-full [&>a]:justify-center [&>a]:whitespace-nowrap sm:[&>a]:w-auto max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
          {customer?.appUserId && (
            <ButtonLink href={`/admin/customers/${customer.appUserId}`} variant="outline" size="sm">
              <UserRound className="size-4" aria-hidden />
              View Customer
            </ButtonLink>
          )}
          {customer?.customerId && (
            <ButtonLink href={`/admin/analytics/predictions/customer/${encodeURIComponent(customer.customerId)}`} variant="outline" size="sm">
              AI profile & score
            </ButtonLink>
          )}
          {customer && mode === "visitor" && (
            <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(customer.customerId)}`} variant="primary" size="sm">
              <Route className="size-4" aria-hidden />
              Full Journey
            </ButtonLink>
          )}
        </div>
      </div>
    </div>
  );

  const tabs = [
    {
      id: "journey",
      label: "Journey",
      icon: "journey",
      content: (
        <>
      {show && (
        <Card className="scroll-mt-32" id="actions">
          <CardHeader
            title={`${SHOW[show].title} (${formatNumber(shownEvents.length)})`}
            description={SHOW[show].description}
            actions={
              <ButtonLink href={`${selfHref}#summary`} variant="ghost" size="xs">
                Close
              </ButtonLink>
            }
          />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "at", label: "Date & Time", render: (r) => formatDateTime(r.at), exportValue: (r) => r.at },
              { key: "action", label: "Action", render: (r) => <Badge tone={r.event === "purchase" ? "success" : r.event === "add_to_cart" ? "warning" : r.resultsCount === 0 || r.event === "search_zero_results" ? "danger" : "info"}>{EVENT_LABELS[r.event] ?? r.event}</Badge>, exportValue: (r) => EVENT_LABELS[r.event] ?? r.event },
              { key: "details", label: "Details", wrap: true, render: (r) => detailText(r) || "—", exportValue: (r) => detailText(r) },
              {
                key: "visit",
                label: "Visit",
                render: (r) =>
                  visitNo.has(r.sessionId) ? (
                    <Link href={visitHref(r.sessionId)} className="font-medium text-brand-700 hover:underline" title="Open this visit's journey">
                      Visit {visitNo.get(r.sessionId)}
                    </Link>
                  ) : (
                    "—"
                  ),
                exportValue: (r) => (visitNo.has(r.sessionId) ? `Visit ${visitNo.get(r.sessionId)}` : ""),
              },
              {
                key: "open",
                label: "Actions",
                export: false,
                render: (r) => {
                  const link = stepHref(r);
                  return link ? (
                    <StepLink link={link} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                      {link.label}
                      {link.external ? <ExternalLink className="size-3" aria-hidden /> : <ChevronRight className="size-3" aria-hidden />}
                    </StepLink>
                  ) : (
                    "—"
                  );
                },
              },
            ]}
            rows={shownEvents.map((e) => ({ id: e.eventId, ...e }))}
            empty="No matching actions in the tracked activity."
            exportName={page.exportable ? `visitor-${show}` : undefined}
          />
        </Card>
      )}
      <Card>
        <CardHeader
          title="Visitor Journey"
          description={`Open a visit to see every step; filter by action type or search; click any step to open the product, order, search or page.${summary.truncated ? " Showing the latest 3,000 actions." : ""}`}
        />
        {page.exportable && timeline.length > 0 && <ExportBar name="visitor-timeline" headers={exportHeaders} matrix={exportRows} />}
        {timeline.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-muted">No website activity tracked.</p>
        ) : (
          <JourneyVisits key={openVisit ?? "latest"} visits={journeyVisits} initialOpen={openVisit} />
        )}
        <Tip>
          Green = orders and logins, amber = cart / checkout / payment steps, blue = searches, red = problems (failed payment, no search results,
          out of stock). The last step of a visit shows where the customer stopped.
        </Tip>
      </Card>
        </>
      ),
    },
    {
      id: "visits",
      label: "Visits",
      icon: "visits",
      count: sessions.length,
      tone: "neutral",
      content: (
      <Card className="scroll-mt-32" id="visits">
        <CardHeader title="Visits" description="Each visit (session), newest first. Click a visit to jump to its actions." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "start", label: "Visit Started", render: (r) => (
                <Link href={`?visit=${encodeURIComponent(r.sessionId)}#visit-${r.sessionId}`} scroll={false} className="font-medium text-brand-700 hover:underline" title="Open this visit's journey">
                  {formatDateTime(r.start)}
                </Link>
              ),
              exportValue: (r) => r.start,
            },
            {
              key: "journey",
              label: "Journey",
              export: false,
              render: (r) => (
                <ButtonLink href={`?visit=${encodeURIComponent(r.sessionId)}#visit-${r.sessionId}`} scroll={false} variant="outline" size="xs" title="Open this visit's step-by-step journey">
                  <Route className="size-3.5" aria-hidden />
                  View Steps
                </ButtonLink>
              ),
            },
            { key: "duration", label: "Duration", render: (r) => duration(r.start, r.end), exportValue: (r) => duration(r.start, r.end) },
            { key: "source", label: "Traffic Source", render: (r) => <TrafficSource row={r} campaign={r.campaign} />, exportValue: (r) => originLabel(r) + (r.campaign ? ` · ${r.campaign}` : "") },
            { key: "device", label: "Device", render: (r) => DEVICE_LABELS[r.device] ?? r.device ?? "—" },
            { key: "landingPage", label: "Landing Page", wrap: true, render: (r) => r.landingPage ?? "—" },
            { key: "pageViews", label: "Pages", render: (r) => formatNumber(r.pageViews) },
            { key: "productViews", label: "Products Viewed", render: (r) => formatNumber(r.productViews) },
            { key: "searches", label: "Searches", render: (r) => formatNumber(r.searches) },
            { key: "cartAdds", label: "Cart Adds", render: (r) => formatNumber(r.cartAdds) },
            { key: "outcome", label: "Outcome", render: (r) => (r.ordered ? <Badge tone="success">Ordered</Badge> : r.checkout ? <Badge tone="warning">Left at checkout</Badge> : r.cartAdds ? <Badge tone="warning">Left with cart</Badge> : <Badge tone="neutral">Browsed</Badge>), exportValue: (r) => (r.ordered ? "Ordered" : r.checkout ? "Left at checkout" : r.cartAdds ? "Left with cart" : "Browsed") },
            { key: "location", label: "Location", render: (r) => r.location ?? "—" },
          ]}
          rows={sessions.map((s) => ({ id: s.sessionId, ...s }))}
          empty="No website visits tracked for this visitor."
          exportName={page.exportable ? "visitor-visits" : undefined}
        />
      </Card>
      ),
    },
    ...(customer
      ? [
          {
            id: "orders",
            label: "Orders",
            icon: "orders",
            count: orders.length,
            tone: "neutral",
            content: (
        <Card>
          <CardHeader title="Orders" description="All orders of this customer, with every status they reached." />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "orderId", label: "Order ID", render: (r) => <Link href={`/admin/orders/${encodeURIComponent(r.orderId)}`} className="font-medium text-brand-700 hover:underline">{r.orderId}</Link>, exportValue: (r) => r.orderId },
              { key: "placedAt", label: "Order Date", render: (r) => (r.placedAt ? formatDateTime(r.placedAt) : "—"), exportValue: (r) => r.placedAt ?? "" },
              { key: "products", label: "Products", wrap: true, render: (r) => r.products.join(", ") || "—", exportValue: (r) => r.products.join("; ") },
              { key: "amount", label: "Order Value", render: (r) => formatINR(r.amount) },
              { key: "paymentMode", label: "Payment Mode", render: (r) => (r.paymentMode ? String(r.paymentMode).toUpperCase() : "—") },
              { key: "status", label: "Current Status", render: (r) => <Badge tone={LIFECYCLE_TONES[r.status]}>{LIFECYCLE[r.status] ?? r.status}</Badge>, exportValue: (r) => LIFECYCLE[r.status] ?? r.status },
              { key: "steps", label: "Status History", wrap: true, render: (r) => ["placed", "shipped", "delivered", "cancelled", "return", "rto", "refunded"].filter((s) => r.steps.includes(s)).map((s) => LIFECYCLE[s]).join(" → "), exportValue: (r) => r.steps.join(" > ") },
            ]}
            rows={orders.map((o) => ({ id: o.orderId, ...o }))}
            empty="No orders yet."
            exportName={page.exportable ? "customer-orders" : undefined}
          />
        </Card>
            ),
          },
        ]
      : []),
    ...(customer || devices.length
      ? [
          {
            id: "profile",
            label: customer ? "Customer & devices" : "Devices",
            icon: "profile",
            content: (
        <div className="grid gap-4 xl:grid-cols-2">
          {customer && (
            <Card>
              <CardHeader title="Customer" />
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 px-4 py-3 text-sm sm:grid-cols-3">
                {[
                  ["Customer ID", customer.customerId],
                  ["Mobile", customer.mobile ?? "—"],
                  ["Delivery Location", locationText(customer.deliveryLocation) ?? "—"],
                  ["Segment", customer.segment ? SEGMENT_LABELS[customer.segment] : "—"],
                  ["Engagement Score", customer.score ?? "—"],
                  ["RFM Score", customer.rfm ?? "—"],
                  ["Total Orders", customer.totalOrders ?? "—"],
                  ["Total Spend", customer.totalSpend != null ? formatINR(customer.totalSpend) : "—"],
                  ["Last Order", customer.lastOrderAt ? formatDateTime(customer.lastOrderAt) : "—"],
                  ["RTO Orders", customer.rtoOrders != null ? `${customer.rtoOrders}${customer.rtoRisk ? " · High risk" : ""}` : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-xs text-ink-muted">{k}</dt>
                    <dd className={cn("truncate font-medium text-ink", k === "RTO Orders" && customer.rtoRisk && "text-danger-ink")}>{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
          {devices.length > 0 && (
            <Card>
              <CardHeader title="Devices Used" description="Browsers / phones this customer has logged in from." />
              <MiniTable selectable remember={false} columnsButton
                columns={[
                  { key: "visitorId", label: "Visitor ID", render: (r) => (r.visitorId === result.data.id ? <span className="font-mono text-xs font-semibold">{r.visitorId} (this one)</span> : <Link href={`/admin/analytics/visitors/${encodeURIComponent(r.visitorId)}`} className="font-mono text-xs text-brand-700 hover:underline">{r.visitorId}</Link>), exportValue: (r) => r.visitorId },
                  { key: "device", label: "Device", render: (r) => DEVICE_LABELS[r.device] ?? r.device ?? "—" },
                  { key: "logins", label: "Logins", render: (r) => formatNumber(r.logins) },
                  { key: "lastSeen", label: "Last Login", render: (r) => formatDateTime(r.lastSeen), exportValue: (r) => r.lastSeen },
                ]}
                rows={devices.map((d) => ({ id: d.visitorId, ...d }))}
              />
            </Card>
          )}
        </div>
            ),
          },
        ]
      : []),
    {
      id: "location",
      label: "Location",
      icon: "location",
      content: (
      <Card>
        <CardHeader title="Location" description="Every location signal we have for this visitor, most reliable first." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "source", label: "Source", render: (r) => <span className="font-medium">{r.source}</span> },
            { key: "place", label: "Location", wrap: true, render: (r) => locationText(r.location) ?? <span className="text-ink-muted">Not available</span>, exportValue: (r) => locationText(r.location) ?? "" },
            { key: "accuracy", label: "Accuracy", render: (r) => r.accuracy },
            { key: "note", label: "How It Is Known", wrap: true, render: (r) => r.note },
          ]}
          rows={[
            customer && { id: "delivery", source: "Delivery / saved address", location: customer.deliveryLocation, accuracy: "Exact", note: customer.deliveryLocation?.source ?? "No order or saved address yet" },
            { id: "pincode", source: "Pincode checked on website", location: locationSignals?.pincode, accuracy: "Area (pincode)", note: locationSignals?.pincode ? "Typed in the delivery check on a product page or at checkout" : "No pincode checked yet" },
            { id: "network", source: "Internet connection", location: locationSignals?.network, accuracy: "Approximate (city)", note: locationSignals?.network ? "From the visitor's network; on mobile data it may show the operator's city" : "Not available (needs the live server behind Cloudflare)" },
          ].filter(Boolean)}
        />
      </Card>
      ),
    },
  ];

  return (
    <>
      {page.header(null)}
      {back}
      {profile}

      {/* Each card is clickable: dates open that visit, Visits opens the visits tab, the rest list those actions. */}
      <div id="summary" className="scroll-mt-24" />
      <StatGrid className="xl:grid-cols-6">
        {/* The date as the value and the time under it, so the date fits a phone's half-width card. */}
        <StatCard label="First Visit" value={formatDate(summary.firstSeen)} icon={CalendarClock} tone="neutral" hint={`${timeOfDay(summary.firstSeen)}Open first visit`} href={visitHref(sessions[sessions.length - 1]?.sessionId)} />
        <StatCard label="Last Activity" value={formatDate(summary.lastSeen)} icon={CalendarClock} tone="neutral" hint={`${timeOfDay(summary.lastSeen)}Open latest visit`} href={visitHref(sessions[0]?.sessionId)} />
        <StatCard label="Visits" value={formatNumber(summary.sessions)} icon={MousePointerClick} tone="info" hint={`${formatNumber(summary.actions)} actions · View visits`} href={sessions.length ? `${selfHref}#visits` : undefined} />
        <StatCard label="Products Viewed" value={formatNumber(summary.productViews)} icon={Eye} tone="info" hint={show === "products" ? "Showing below · click to hide" : "View products"} href={summary.productViews ? showHref("products") : undefined} className={cn(show === "products" && "border-brand-600 ring-1 ring-brand-600")} />
        <StatCard label="Searches" value={formatNumber(summary.searches)} icon={Search} tone="info" hint={show === "searches" ? "Showing below · click to hide" : "View searches"} href={summary.searches ? showHref("searches") : undefined} className={cn(show === "searches" && "border-brand-600 ring-1 ring-brand-600")} />
        <StatCard label="Cart Adds / Orders" value={`${formatNumber(summary.cartAdds)} / ${formatNumber(summary.orders)}`} icon={ShoppingCart} hint={show === "cart" ? "Showing below · click to hide" : "View cart & orders"} href={summary.cartAdds || summary.orders ? showHref("cart") : undefined} className={cn(show === "cart" && "border-brand-600 ring-1 ring-brand-600")} />
      </StatGrid>

      <div className="mt-5">
        <DashboardTabs tabs={tabs} />
      </div>
    </>
  );
}
