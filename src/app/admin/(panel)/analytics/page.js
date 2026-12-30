import { Eye, IndianRupee, MousePointerClick, Percent, ShoppingBag, ShoppingCart, Truck, Users } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDate, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart, DonutChart, LineChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { ButtonLink } from "@/components/ui/button";
import { AnalyticsLoadState, AxisFrame, ComputedNote, DEVICE_LABELS, EVENT_LABELS, PAGE_LABELS, PLATFORM_OPTIONS, RangeNote, Tip, TrackingNote, analyticsPage, platformParam, rangeParams } from "@/components/admin/analytics/analytics-parts";
import { UrlSelect } from "@/components/admin/analytics/analytics-controls";
import { Suspense } from "react";
export const metadata = { title: "Behaviour Overview" };

/** How sure the API is about a visit's source (traffic-source.js visitChannel). */
const RELIABILITY = {
  confirmed: { label: "Confirmed", badge: "bg-success-bg text-success-ink", dot: "bg-success-ink" },
  likely: { label: "Likely", badge: "bg-info-bg text-info-ink", dot: "bg-info-ink" },
  unknown: { label: "Not known", badge: "bg-neutral-bg text-neutral-ink", dot: "bg-ink-muted" },
};

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
const vs = (v) => (v == null ? undefined : v);
const share = (part, whole) => (whole ? (part / whole) * 100 : null);

/** Behaviour Overview: traffic, conversion and order outcomes for the period, with traffic sources and devices. */
export default async function AnalyticsOverviewPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "overview", title: "Behaviour Overview", description: "Website traffic, conversion and order outcomes for the selected period.", searchParams: sp });
  if (page.denied) return page.denied;

  const platform = platformParam(sp) ?? "all";
  const result = await loadAnalytics(page.user, "overview", { ...rangeParams(sp), platform: platform === "all" ? undefined : platform });
  const blocked = AnalyticsLoadState({ result, what: "the behaviour overview" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, byPlatform, trackingSince, kpis: k, changes: c, trend, hourly, sources: rawSources, channels, devices, pages, events, visitorMix, computed } = result.data;
  const platformHref = (next) => {
    const q = new URLSearchParams({ from: range.from, to: range.to });
    if (next !== "all") q.set("platform", next);
    return `/admin/analytics?${q}`;
  };
  // Sales and Operations team members see their part only (the API leaves the rest out): no money for sales, no traffic for operations.
  const { hideMoney = false, hideTraffic = false } = result.data.access ?? {};
  // An API version without channels sends { source, sessions } rows: show them as they are instead of blank cells.
  const sources = (rawSources ?? []).map((s) => (s.channelLabel ? s : { channel: "other", channelLabel: "—", source: s.source || "Direct", campaign: null, how: "—", sessions: s.sessions }));
  const keep = new URLSearchParams({ from: range.from, to: range.to }).toString();
  const dayLink = (day) => `/admin/analytics?from=${day}&to=${day}`;
  // One day (e.g. Today): hour by hour; a point opens that day's visitors, a bar the orders list.
  // Longer periods: day by day; a point or bar opens that day (shown hour by hour).
  const byHour = Array.isArray(hourly) && hourly.length > 0;
  const visitsData = byHour
    ? hourly.map((h) => ({ ...h, href: `/admin/analytics/visitors?${keep}` }))
    : // Visits exist only from the day tracking started: earlier days are left off, not drawn as zero.
      // (trackingSince undefined: the API did not report it, so every day is drawn as before.)
      (trackingSince === undefined ? trend : trackingSince ? trend.filter((d) => d.day >= trackingSince) : []).map((d) => ({ ...d, href: dayLink(d.day) }));
  const ordersData = byHour ? hourly.map((h) => ({ ...h, href: "/admin/orders" })) : trend.map((d) => ({ ...d, href: dayLink(d.day) }));
  const visitsPartial = !byHour && trackingSince && trackingSince > range.from;
  const axisX = byHour ? "Hour of the day (IST)" : "Date (MM-DD)";
  const totalSessions = sources.reduce((s, x) => s + x.sessions, 0);
  // Traffic Sources: totals per channel for the drop-down (in the API's channel order), and the ?channel filter.
  const channelHelp = channels ?? [];
  const channelTotals = channelHelp
    .map((c) => ({ ...c, sessions: sources.filter((s) => s.channel === c.key).reduce((t, s) => t + s.sessions, 0) }))
    .filter((c) => c.sessions > 0);
  const channel = channelHelp.some((c) => c.key === sp.channel) ? sp.channel : "";
  const shownSources = channel ? sources.filter((s) => s.channel === channel) : sources;
  // Share of all visits per reliability (Confirmed / Likely / Not known), for the line above the table.
  const reliabilityMix = Object.keys(RELIABILITY)
    .map((key) => ({ key, sessions: sources.filter((s) => s.reliability === key).reduce((t, s) => t + s.sessions, 0) }))
    .filter((m) => m.sessions > 0);
  const totalViews = pages.reduce((s, x) => s + x.views, 0);
  return (
    <>
      {page.header(range)}
      <RangeNote range={range} />
      <TrackingNote range={range} since={trackingSince} />

      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Platform">
        <span className="mr-1 text-xs font-medium text-ink-soft">Data Source:</span>
        {PLATFORM_OPTIONS.map((opt) => (
          <ButtonLink
            key={opt.value}
            href={platformHref(opt.value)}
            size="xs"
            variant={platform === opt.value ? "primary" : "outline"}
            aria-pressed={platform === opt.value}
          >
            {opt.value === "web" ? "Website Data" : opt.value === "android" ? "Android App Data" : opt.label}
          </ButtonLink>
        ))}
      </div>

      {!hideTraffic && byPlatform && (
        <div className={platform === "all" ? "mb-4 grid gap-4 md:grid-cols-2" : "mb-4 grid gap-4"}>
          {(platform === "all" || platform === "web") && (
            <Card>
              <CardHeader
                title="Website Data"
                description="First-party storefront activity (platform = web)"
                actions={
                  platform === "all" ? (
                    <ButtonLink href={platformHref("web")} size="xs" variant="outline">Filter Website</ButtonLink>
                  ) : (
                    <ButtonLink href={`/admin/analytics/visitors?from=${range.from}&to=${range.to}&platform=web`} size="xs" variant="outline">Website Visitor Journey</ButtonLink>
                  )
                }
              />
              <CardBody className="grid grid-cols-3 gap-3 text-sm">
                <div><div className="text-xs text-ink-muted">Visitors</div><div className="font-semibold tabular">{formatNumber(byPlatform.web?.visitors ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Sessions</div><div className="font-semibold tabular">{formatNumber(byPlatform.web?.sessions ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Conversion</div><div className="font-semibold tabular">{formatPercent(byPlatform.web?.conversionPct)}</div></div>
                <div><div className="text-xs text-ink-muted">Product Views</div><div className="font-semibold tabular">{formatNumber(byPlatform.web?.productViews ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Add to Cart</div><div className="font-semibold tabular">{formatNumber(byPlatform.web?.addToCart ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Orders</div><div className="font-semibold tabular">{formatNumber(byPlatform.web?.purchaseSessions ?? 0)}</div></div>
              </CardBody>
            </Card>
          )}
          {(platform === "all" || platform === "android") && (
            <Card>
              <CardHeader
                title="Android App Data"
                description="First-party mobile app activity (platform = android)"
                actions={<ButtonLink href={`/admin/analytics/visitors?from=${range.from}&to=${range.to}&platform=android`} size="xs" variant="outline">App Visitor Journey</ButtonLink>}
              />
              <CardBody className="grid grid-cols-3 gap-3 text-sm">
                <div><div className="text-xs text-ink-muted">App Visitors</div><div className="font-semibold tabular">{formatNumber(byPlatform.android?.visitors ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Sessions</div><div className="font-semibold tabular">{formatNumber(byPlatform.android?.sessions ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">First Opens</div><div className="font-semibold tabular">{formatNumber(byPlatform.android?.firstOpens ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Product Views</div><div className="font-semibold tabular">{formatNumber(byPlatform.android?.productViews ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Add to Cart</div><div className="font-semibold tabular">{formatNumber(byPlatform.android?.addToCart ?? 0)}</div></div>
                <div><div className="text-xs text-ink-muted">Orders</div><div className="font-semibold tabular">{formatNumber(byPlatform.android?.purchaseSessions ?? 0)}</div></div>
              </CardBody>
            </Card>
          )}
        </div>
      )}

      <StatGrid>
        {!hideTraffic && (
          <>
        <StatCard label="Visitors" value={formatNumber(k.visitors)} icon={Users} tone="info" delta={vs(c.visitors)} hint={`${formatNumber(visitorMix.returning)} returning · see each visitor`} href={`/admin/analytics/visitors?${keep}`} />
        <StatCard label="Sessions" value={formatNumber(k.sessions)} icon={MousePointerClick} tone="info" delta={vs(c.sessions)} href={`/admin/analytics/funnel?${keep}`} />
        <StatCard label="Conversion Rate" value={formatPercent(k.conversionPct)} icon={Percent} delta={vs(c.conversionPct)} hint="Sessions with an order" href={`/admin/analytics/funnel?${keep}`} />
        <StatCard label="Product Views" value={formatNumber(k.productViews)} icon={Eye} tone="neutral" delta={vs(c.productViews)} hint={`${formatNumber(k.addToCart)} add to cart`} href={`/admin/analytics/products?${keep}`} />
          </>
        )}
        <StatCard label="Orders Placed" value={formatNumber(k.ordersPlaced)} icon={ShoppingCart} delta={vs(c.ordersPlaced)} href="/admin/orders" />
        {!hideMoney && (
          <>
        <StatCard label="Order Value" value={formatINR(k.revenuePlaced)} icon={IndianRupee} delta={vs(c.revenuePlaced)} href={`/admin/analytics/products?${keep}`} />
        <StatCard label="Average Order Value" value={formatINR(k.aov)} icon={ShoppingBag} tone="warning" delta={vs(c.aov)} href="/admin/analytics/customers" />
          </>
        )}
        <StatCard label="Delivered Orders" value={formatNumber(k.delivered)} icon={Truck} tone="brand" hint={hideMoney ? undefined : formatINR(k.deliveredValue)} href="/admin/orders" />
      </StatGrid>

      <Card className="mt-4">
        <CardHeader title="Order Status Summary" description="Order lines counted on the day each status was reached." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "label", label: "Order Status" },
            { key: "orders", label: "Number of Orders", render: (r) => formatNumber(r.orders) },
            ...(hideMoney ? [] : [{ key: "note", label: "Order Value (₹)", render: (r) => r.note }]),
          ]}
          rows={[
            { id: "placed", label: "Placed", orders: k.ordersPlaced, note: formatINR(k.revenuePlaced) },
            { id: "delivered", label: "Delivered", orders: k.delivered, note: formatINR(k.deliveredValue) },
            { id: "cancelled", label: "Cancelled / Rejected", orders: k.cancelled, note: "—" },
            { id: "rto", label: "Returned to Origin (RTO)", orders: k.rto, note: "—" },
            { id: "return", label: "Return Requested", orders: k.returned, note: "—" },
            { id: "refunded", label: "Refunded", orders: k.refunded, note: formatINR(k.refundAmount) },
          ]}
          exportName={page.exportable ? "order-status-summary" : undefined}
        />
        <Tip>For high RTO, confirm COD orders before dispatch; for high cancellations, review stock and delivery timelines.</Tip>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {!hideTraffic && (
        <Card>
          <CardHeader
            title={byHour ? "Hourly Visits Trend" : "Daily Visits Trend"}
            description={
              byHour
                ? "Sessions and unique visitors per hour. Hover or tap a point to see the numbers; click it to see that day's visitors."
                : `Sessions and unique visitors per day${visitsPartial ? `, from ${formatDate(trackingSince)} (when tracking started)` : ""}. Hover or tap a point to see the numbers; click it to see that day hour by hour.`
            }
          />
          <CardBody>
            <AxisFrame y="Number of Sessions / Visitors" x={axisX}>
              <LineChart
                data={visitsData}
                series={[{ key: "sessions", label: "Sessions", color: "#3b82f6" }, { key: "visitors", label: "Visitors", color: "#10b981" }]}
                label={byHour ? "Sessions and visitors by hour" : "Sessions and visitors by day"}
                empty="No sessions in this period."
                dots
                hrefKey="href"
                linkHint={byHour ? "Click to see the visitors" : "Click to see this day hour by hour"}
              />
            </AxisFrame>
          </CardBody>
        </Card>
        )}
        <Card>
          <CardHeader
            title={byHour ? "Hourly Orders Trend" : "Daily Orders Trend"}
            description={
              byHour
                ? `Orders placed per hour${k.ordersPlaced === 0 ? " (none placed yet in this period)" : ""}. Hover or tap a bar to see the number; click it to open Manage Orders.`
                : "Orders placed per day. Hover or tap a bar to see the number; click it to see that day hour by hour."
            }
          />
          <CardBody>
            <AxisFrame y="Number of Orders" x={axisX}>
              <BarChart
                data={ordersData}
                series={[{ key: "orders", label: "Orders", color: "#f59e0b" }]}
                label={byHour ? "Orders placed by hour" : "Orders placed by day"}
                empty="No orders in this period."
                hrefKey="href"
                linkHint={byHour ? "Click to open Manage Orders" : "Click to see this day hour by hour"}
              />
            </AxisFrame>
          </CardBody>
        </Card>
      </div>

      {!hideTraffic && (
      <Card className="mt-4">
        <CardHeader
          title="Traffic Sources: Where Visits Came From"
          description="Each row is a group of visits from the same source. Reliability shows how sure we are: Confirmed (the ad / link tag says so), Likely (worked out from the website the visitor came from), Not known (no information)."
          actions={
            <Suspense fallback={null}>
              <UrlSelect
                name="channel"
                label="Visit source"
                value={channel}
                options={[
                  { value: "", label: `All sources (${formatNumber(totalSessions)} visits)` },
                  ...channelTotals.map((c) => ({ value: c.key, label: `${c.label} (${formatNumber(c.sessions)})` })),
                ]}
              />
            </Suspense>
          }
        />
        {totalSessions > 0 && reliabilityMix.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2 text-xs text-ink-soft">
            <span className="font-medium text-ink">Reliability of this data:</span>
            {reliabilityMix.map((m) => (
              <span key={m.key} className="inline-flex items-center gap-1.5">
                <span className={`inline-block size-2 rounded-full ${RELIABILITY[m.key].dot}`} aria-hidden />
                {RELIABILITY[m.key].label} {formatPercent(share(m.sessions, totalSessions))} of visits
              </span>
            ))}
          </p>
        )}
        <MiniTable selectable remember={false} columnsButton
          // Fixed widths with wrapping, so every column fits the card without sideways scrolling or cut text.
          // The export keeps each field in its own column.
          columns={[
            {
              key: "channelLabel",
              label: "Visit Source / Platform",
              width: 230,
              growable: true,
              wrap: true,
              render: (r) => (
                <span className="block min-w-0 whitespace-normal">
                  <span className="block font-medium text-ink">{r.channelLabel}</span>
                  <span className="block text-xs text-ink-muted">{r.source}</span>
                </span>
              ),
            },
            { key: "campaign", label: "Ad Campaign", width: 200, growable: true, wrap: true, render: (r) => (r.campaign ? <span className="block whitespace-normal break-words">{r.campaign}</span> : <span className="text-ink-muted">—</span>) },
            { key: "sessions", label: "Visits", width: 90, growable: true, render: (r) => formatNumber(r.sessions) },
            { key: "share", label: "% of Visits", width: 110, growable: true, render: (r) => formatPercent(share(r.sessions, totalSessions)) },
            {
              key: "reliability",
              label: "Reliability (how identified)",
              wrap: true,
              render: (r) => {
                const rel = RELIABILITY[r.reliability];
                return (
                  <span className="block min-w-0 whitespace-normal">
                    {rel ? <span className={`inline-block rounded px-1.5 py-0.5 text-micro font-semibold ${rel.badge}`}>{rel.label}</span> : <span className="text-ink-muted">—</span>}
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{r.how}</span>
                  </span>
                );
              },
            },
          ]}
          exportColumns={[
            { label: "Visit Source", value: (r) => r.channelLabel },
            { label: "Platform", value: (r) => r.source },
            { label: "Ad Campaign", value: (r) => r.campaign ?? "" },
            { label: "Visits", value: (r) => r.sessions },
            { label: "% of Visits", value: (r) => Math.round(share(r.sessions, totalSessions) * 10) / 10 },
            { label: "Reliability", value: (r) => RELIABILITY[r.reliability]?.label ?? "" },
            { label: "How Identified", value: (r) => r.how },
          ]}
          rows={shownSources.map((s, i) => ({ id: `${s.channel}-${s.source}-${s.campaign ?? ""}-${i}`, ...s }))}
          empty={channel ? "No visits from this source in this period." : "No visits in this period."}
          exportName={page.exportable ? "traffic-sources" : undefined}
        />
        <details className="group border-t border-line px-4 py-2 text-xs text-ink-soft">
          <summary className="cursor-pointer py-1 font-medium text-ink select-none">What does each visit source mean?</summary>
          <dl className="mt-1 grid gap-x-6 gap-y-1.5 pb-1 sm:grid-cols-2">
            {channelHelp.map((c) => (
              <div key={c.key} className="min-w-0">
                <dt className="font-medium text-ink">{c.label}</dt>
                <dd className="leading-relaxed">{c.means}</dd>
              </div>
            ))}
          </dl>
        </details>
        <Tip>Meta ads are recognised by their link tags (utm_medium=paid_social). Add utm_source / utm_medium / utm_campaign to Google ads, WhatsApp and SMS links too, so they are reported by name instead of “Search Engines” or “Direct”.</Tip>
      </Card>
      )}

      {!hideTraffic && (
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Devices" />
          <CardBody className="flex justify-center">
            <DonutChart
              data={(devices.length ? devices : [{ device: "unknown", sessions: 0 }]).map((d, i) => ({ label: DEVICE_LABELS[d.device] ?? d.device, value: d.sessions, color: COLORS[i % COLORS.length] }))}
              centerValue={formatNumber(devices.reduce((s, d) => s + d.sessions, 0))}
              centerLabel="Sessions"
              label="Sessions by device"
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Top Pages" />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "pageType", label: "Page Type", render: (r) => PAGE_LABELS[r.pageType] ?? r.pageType, exportValue: (r) => PAGE_LABELS[r.pageType] ?? r.pageType },
              { key: "views", label: "Page Views", render: (r) => formatNumber(r.views) },
              { key: "share", label: "Share of Page Views (%)", render: (r) => formatPercent(share(r.views, totalViews)), exportValue: (r) => Math.round(share(r.views, totalViews) * 10) / 10 },
            ]}
            rows={pages.map((p) => ({ id: p.pageType, ...p }))}
            empty="No page views in this period."
            exportName={page.exportable ? "top-pages" : undefined}
          />
        </Card>
        <Card>
          <CardHeader title="User Actions" description="Every tracked action, most frequent first." />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "event", label: "User Action", render: (r) => EVENT_LABELS[r.event] ?? r.event, exportValue: (r) => EVENT_LABELS[r.event] ?? r.event },
              { key: "events", label: "Times Performed", render: (r) => formatNumber(r.events) },
            ]}
            rows={events.map((e) => ({ id: e.event, ...e }))}
            empty="No actions in this period."
            exportName={page.exportable ? "user-actions" : undefined}
          />
        </Card>
      </div>
      )}
      <ComputedNote computed={computed} jobs={[{ key: "rollup_today", label: "today" }, { key: "order_lifecycle", label: "orders" }, { key: "rollups", label: "daily summaries" }]} />
    </>
  );
}
