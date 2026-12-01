import { Eye, IndianRupee, MousePointerClick, Percent, ShoppingBag, ShoppingCart, Truck, Users } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDate, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart, DonutChart, LineChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, AxisFrame, ComputedNote, DEVICE_LABELS, EVENT_LABELS, PAGE_LABELS, RangeNote, Tip, TrackingNote, analyticsPage, rangeParams, sourceLabel } from "@/components/admin/analytics/analytics-parts";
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

  const { range, trackingSince, kpis: k, changes: c, trend, sources, devices, pages, events, visitorMix, computed } = result.data;
  const keep = new URLSearchParams({ from: range.from, to: range.to }).toString();
  // Visits exist only from the day tracking started: earlier days are left off the visits chart, not drawn as zero.
  const visitsTrend = trackingSince ? trend.filter((d) => d.day >= trackingSince) : [];
  const visitsPartial = trackingSince && trackingSince > range.from;
  const totalSessions = sources.reduce((s, x) => s + x.sessions, 0);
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
        <MiniTable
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
            title="Daily Visits Trend"
            description={`Sessions and unique visitors per day${visitsPartial ? `, from ${formatDate(trackingSince)} (when tracking started)` : ""}. Hover to see each day's numbers.`}
          />
          <CardBody>
            <AxisFrame y="Number of Sessions / Visitors" x="Date (MM-DD)">
              <LineChart data={visitsTrend} series={[{ key: "sessions", label: "Sessions", color: "#3b82f6" }, { key: "visitors", label: "Visitors", color: "#10b981" }]} label="Sessions and visitors by day" empty="No sessions in this period." />
            </AxisFrame>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Daily Orders Trend" description="Orders placed per day. Hover a bar to see the number." />
          <CardBody>
            <AxisFrame y="Number of Orders" x="Date (MM-DD)">
              <BarChart data={trend} series={[{ key: "orders", label: "Orders", color: "#f59e0b" }]} label="Orders placed by day" empty="No orders in this period." />
            </AxisFrame>
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Traffic Sources" description="UTM source, else the referring website; Direct when neither." />
          <MiniTable
            columns={[
              { key: "source", label: "Traffic Source", render: (r) => sourceLabel(r.source), exportValue: (r) => sourceLabel(r.source) },
              { key: "sessions", label: "Number of Sessions", render: (r) => formatNumber(r.sessions) },
              { key: "share", label: "Share of Sessions (%)", render: (r) => formatPercent(share(r.sessions, totalSessions)), exportValue: (r) => Math.round(share(r.sessions, totalSessions) * 10) / 10 },
            ]}
            rows={sources.map((s) => ({ id: s.source, ...s }))}
            empty="No sessions in this period."
            exportName={page.exportable ? "traffic-sources" : undefined}
          />
          <Tip>Add utm_source / utm_campaign to shared and campaign links so they are reported by name.</Tip>
        </Card>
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
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Top Pages" />
          <MiniTable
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
          <MiniTable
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
