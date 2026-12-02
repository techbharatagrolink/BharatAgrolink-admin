import { Eye, IndianRupee, MousePointerClick, Percent, ShoppingBag, ShoppingCart, Truck, Users } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDate, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart, DonutChart, LineChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, AxisFrame, ComputedNote, DEVICE_LABELS, EVENT_LABELS, PAGE_LABELS, RangeNote, Tip, TrackingNote, analyticsPage, rangeParams } from "@/components/admin/analytics/analytics-parts";
import { UrlSelect } from "@/components/admin/analytics/analytics-controls";
import { Suspense } from "react";
export const metadata = { title: "Behaviour Overview" };

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
const vs = (v) => (v == null ? undefined : v);
const share = (part, whole) => (whole ? (part / whole) * 100 : null);

/** Behaviour Overview: traffic, conversion and order outcomes for the period, with traffic sources and devices. */
export default async function AnalyticsOverviewPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "overview", title: "Behaviour Overview", description: "Website traffic, conversion and order outcomes for the selected period.", searchParams: sp });
  if (page.denied) return page.denied;

  const result = await loadAnalytics(page.user, "overview", rangeParams(sp));
  const blocked = AnalyticsLoadState({ result, what: "the behaviour overview" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, trackingSince, kpis: k, changes: c, trend, hourly, sources: rawSources, channels, devices, pages, events, visitorMix, computed } = result.data;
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
  const totalViews = pages.reduce((s, x) => s + x.views, 0);
  return (
    <>
      {page.header(range)}
      <RangeNote range={range} />
      <TrackingNote range={range} since={trackingSince} />

      <StatGrid>
        <StatCard label="Visitors" value={formatNumber(k.visitors)} icon={Users} tone="info" delta={vs(c.visitors)} hint={`${formatNumber(visitorMix.returning)} returning · see each visitor`} href={`/admin/analytics/visitors?${keep}`} />
        <StatCard label="Sessions" value={formatNumber(k.sessions)} icon={MousePointerClick} tone="info" delta={vs(c.sessions)} href={`/admin/analytics/funnel?${keep}`} />
        <StatCard label="Conversion Rate" value={formatPercent(k.conversionPct)} icon={Percent} delta={vs(c.conversionPct)} hint="Sessions with an order" href={`/admin/analytics/funnel?${keep}`} />
        <StatCard label="Product Views" value={formatNumber(k.productViews)} icon={Eye} tone="neutral" delta={vs(c.productViews)} hint={`${formatNumber(k.addToCart)} add to cart`} href={`/admin/analytics/products?${keep}`} />
        <StatCard label="Orders Placed" value={formatNumber(k.ordersPlaced)} icon={ShoppingCart} delta={vs(c.ordersPlaced)} href="/admin/orders" />
        <StatCard label="Order Value" value={formatINR(k.revenuePlaced)} icon={IndianRupee} delta={vs(c.revenuePlaced)} href={`/admin/analytics/products?${keep}`} />
        <StatCard label="Average Order Value" value={formatINR(k.aov)} icon={ShoppingBag} tone="warning" delta={vs(c.aov)} href="/admin/analytics/customers" />
        <StatCard label="Delivered Orders" value={formatNumber(k.delivered)} icon={Truck} tone="brand" hint={formatINR(k.deliveredValue)} href="/admin/orders" />
      </StatGrid>

      <Card className="mt-4">
        <CardHeader title="Order Status Summary" description="Order lines counted on the day each status was reached." />
        <MiniTable selectable
          columns={[
            { key: "label", label: "Order Status" },
            { key: "orders", label: "Number of Orders", render: (r) => formatNumber(r.orders) },
            { key: "note", label: "Order Value (₹)", render: (r) => r.note },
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

      <Card className="mt-4">
        <CardHeader
          title="Traffic Sources"
          description="Where each visit came from: the channel (paid ad, search, social, direct…), the platform and the ad campaign."
          actions={
            <Suspense fallback={null}>
              <UrlSelect
                name="channel"
                label="Channel"
                value={channel}
                options={[
                  { value: "", label: `All channels (${formatNumber(totalSessions)} sessions)` },
                  ...channelTotals.map((c) => ({ value: c.key, label: `${c.label} (${formatNumber(c.sessions)})` })),
                ]}
              />
            </Suspense>
          }
        />
        <MiniTable selectable
          // Fixed widths with wrapping, so every column fits the card without sideways scrolling or cut text;
          // the platform sits under the channel name. The export keeps each field in its own column.
          columns={[
            {
              key: "channelLabel",
              label: "Channel / Platform",
              width: 250,
              wrap: true,
              render: (r) => (
                <span className="block min-w-0 whitespace-normal">
                  <span className="block font-medium text-ink">{r.channelLabel}</span>
                  <span className="block text-xs text-ink-muted">{r.source}</span>
                </span>
              ),
            },
            { key: "campaign", label: "Ad Campaign", width: 210, wrap: true, render: (r) => (r.campaign ? <span className="block whitespace-normal break-words">{r.campaign}</span> : <span className="text-ink-muted">—</span>) },
            { key: "sessions", label: "Sessions", width: 110, render: (r) => formatNumber(r.sessions) },
            { key: "share", label: "Share (%)", width: 110, render: (r) => formatPercent(share(r.sessions, totalSessions)) },
            { key: "how", label: "How We Know", wrap: true, render: (r) => <span className="block whitespace-normal text-xs leading-relaxed text-ink-soft">{r.how}</span> },
          ]}
          exportColumns={[
            { label: "Channel", value: (r) => r.channelLabel },
            { label: "Platform / Source", value: (r) => r.source },
            { label: "Ad Campaign", value: (r) => r.campaign ?? "" },
            { label: "Number of Sessions", value: (r) => r.sessions },
            { label: "Share of Sessions (%)", value: (r) => Math.round(share(r.sessions, totalSessions) * 10) / 10 },
            { label: "How We Know", value: (r) => r.how },
          ]}
          rows={shownSources.map((s, i) => ({ id: `${s.channel}-${s.source}-${s.campaign ?? ""}-${i}`, ...s }))}
          empty={channel ? "No sessions from this channel in this period." : "No sessions in this period."}
          exportName={page.exportable ? "traffic-sources" : undefined}
        />
        <details className="group border-t border-line px-4 py-2 text-xs text-ink-soft">
          <summary className="cursor-pointer py-1 font-medium text-ink select-none">What do these channels mean?</summary>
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
          <MiniTable selectable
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
          <MiniTable selectable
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
      <ComputedNote computed={computed} jobs={[{ key: "rollup_today", label: "today" }, { key: "order_lifecycle", label: "orders" }, { key: "rollups", label: "daily summaries" }]} />
    </>
  );
}
