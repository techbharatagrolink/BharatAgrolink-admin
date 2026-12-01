import { loadSeo, rangeParams } from "@/lib/services/admin/seo";
import { Card, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/page";
import { formatDate, formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { IntegrationsCard, KpiCard, RangeNote, SeoLoadState, Unavailable, seoPage } from "@/components/admin/seo/seo-parts";
import { AttributionRunButton } from "@/components/admin/seo/attribution-run-button";
import { ExportButton } from "@/components/data-table/export-button";
import { exportMatrix } from "@/lib/csv";

// Export rows are turned into plain values here: a server page cannot pass functions (column
// value getters) to the client ExportButton, and doing so crashed the whole page.
const exportSheet = (columns, rows) => {
  const sheet = exportMatrix(columns, rows ?? []);
  return { headers: sheet.headers, matrix: sheet.rows };
};

export const metadata = { title: "Orders & Revenue" };

const change = (now, before) => (before == null || before === 0 ? null : ((now - before) / before) * 100);
const pct = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : "—");

/**
 * Orders & Revenue (task #104): which channel (organic search, AI assistants, social...) the marketplace
 * orders came from, by the website's own visit tracking. GMV (Delivered) counts delivered items only and is
 * never labelled company revenue.
 */
export default async function SeoOrdersPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await seoPage({
    title: "Orders & Revenue",
    description: "Orders and GMV (Delivered) by where the customer came from: organic search, AI assistants, social and more.",
    range: true,
  });
  if (page.denied) return page.denied;

  const result = await loadSeo(page.user, "organic-commerce", rangeParams(sp));
  const blocked = SeoLoadState({ result, what: "Orders & Revenue" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const d = result.data;
  const runButton = page.canEdit ? <AttributionRunButton /> : null;

  if (d.status === "unavailable")
    return (
      <>
        {page.header(d.range)}
        <RangeNote range={d.range} />
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="min-w-0 xl:col-span-2">
            <CardHeader title="Orders & Revenue" actions={runButton} />
            <Unavailable>{d.reason}</Unavailable>
          </Card>
          <IntegrationsCard integrations={d.integrations} />
        </div>
      </>
    );

  const cur = d.current;
  const prev = d.previous;
  const sync = d.integrations.find((i) => i.key === "orders");
  const source = `Marketplace orders + website visits (last non-direct visit, ${d.rule.lookbackDays} days)`;
  const kpi = (key, label, unit, channel, field) => {
    const value = cur.channels[channel][field];
    const before = prev ? prev.channels[channel][field] : null;
    const c = change(value, before);
    return {
      key,
      label,
      unit,
      status: d.status,
      value,
      change: c,
      note: prev ? (c == null ? "No comparison: previous period was 0" : null) : "Previous period is before visit tracking started",
      source,
      lastSyncAt: sync?.lastSuccessAt ?? null,
    };
  };
  const kpis = [
    kpi("organic_orders", "Organic Orders", "count", "organic", "orders"),
    kpi("organic_gmv", d.revenueLabel, "inr", "organic", "deliveredValue"),
    kpi("ai_orders", "AI Assistant Orders", "count", "ai", "orders"),
    kpi("ai_gmv", "AI Assistant GMV (Delivered)", "inr", "ai", "deliveredValue"),
  ];

  return (
    <>
      {page.header(d.range)}
      <RangeNote range={d.range} />
      {d.partial && (
        <Notice tone="warning" title="Part of this range has no visit data">
          {d.partial}
        </Notice>
      )}

      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <KpiCard key={k.key} kpi={k} />
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Orders by channel"
          description={`${formatNumber(cur.total.orders)} orders placed in this period. GMV (Delivered) = delivered items only, by order date.`}
          actions={runButton}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Channel</th>
                <th className="px-4 py-2 text-right font-medium">Orders</th>
                <th className="px-4 py-2 text-right font-medium">Share</th>
                <th className="px-4 py-2 text-right font-medium">vs previous</th>
                <th className="px-4 py-2 text-right font-medium">Delivered orders</th>
                <th className="px-4 py-2 text-right font-medium">Placed value</th>
                <th className="px-4 py-2 text-right font-medium">GMV (Delivered)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular">
              {d.channels.map((ch) => {
                const row = cur.channels[ch.key];
                const c = prev ? change(row.orders, prev.channels[ch.key].orders) : null;
                return (
                  <tr key={ch.key} className={row.orders ? "" : "text-ink-muted"}>
                    <td className="px-4 py-2 font-medium text-ink">{ch.label}</td>
                    <td className="px-4 py-2 text-right">{formatNumber(row.orders)}</td>
                    <td className="px-4 py-2 text-right">{pct(row.orders, cur.total.orders)}</td>
                    <td className="px-4 py-2 text-right text-xs">{c == null ? "—" : `${c >= 0 ? "▲" : "▼"} ${Math.abs(c).toFixed(1)}%`}</td>
                    <td className="px-4 py-2 text-right">{formatNumber(row.deliveredOrders)}</td>
                    <td className="px-4 py-2 text-right">{formatINR(row.placedValue)}</td>
                    <td className="px-4 py-2 text-right">{formatINR(row.deliveredValue)}</td>
                  </tr>
                );
              })}
              <tr className="font-semibold">
                <td className="px-4 py-2">Total</td>
                <td className="px-4 py-2 text-right">{formatNumber(cur.total.orders)}</td>
                <td className="px-4 py-2 text-right">100%</td>
                <td className="px-4 py-2 text-right text-xs">—</td>
                <td className="px-4 py-2 text-right">{formatNumber(cur.total.deliveredOrders)}</td>
                <td className="px-4 py-2 text-right">{formatINR(cur.total.placedValue)}</td>
                <td className="px-4 py-2 text-right">{formatINR(cur.total.deliveredValue)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader title="Orders by source" description="Each source within its channel (google, bing, chatgpt, gemini, facebook...)." />
          {cur.sources.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-ink-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Source</th>
                    <th className="px-4 py-2 font-medium">Channel</th>
                    <th className="px-4 py-2 text-right font-medium">Orders</th>
                    <th className="px-4 py-2 text-right font-medium">Placed value</th>
                    <th className="px-4 py-2 text-right font-medium">GMV (Delivered)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line tabular">
                  {cur.sources.slice(0, 25).map((s) => (
                    <tr key={`${s.channel}|${s.source}`}>
                      <td className="px-4 py-2 font-medium text-ink">{s.source}</td>
                      <td className="px-4 py-2 text-ink-soft">{d.channels.find((c) => c.key === s.channel)?.label ?? s.channel}</td>
                      <td className="px-4 py-2 text-right">{formatNumber(s.orders)}</td>
                      <td className="px-4 py-2 text-right">{formatINR(s.placedValue)}</td>
                      <td className="px-4 py-2 text-right">{formatINR(s.deliveredValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Unavailable>No order in this period could be linked to a tracked visit with a source.</Unavailable>
          )}
        </Card>
        <IntegrationsCard integrations={d.integrations} />
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Attributed orders"
          description="Every order in this period that was linked to a visit, for reconciling against the order list."
          actions={
            <ExportButton
              name="seo-attributed-orders"
              {...exportSheet([
                { label: "Order ID", value: (o) => o.order_id },
                { label: "Order Date", value: (o) => o.order_date },
                { label: "Source", value: (o) => o.source },
                { label: "Medium", value: (o) => o.medium },
                { label: "Placed Value", value: (o) => Number(o.placed_value) },
                { label: "Item Statuses", value: (o) => o.line_statuses || "" },
                { label: "Rule", value: (o) => o.attribution_rule },
              ], d.orders)}
            />
          }
        />
        {d.orders.length ? (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Order</th>
                  <th className="px-4 py-2 font-medium">Placed</th>
                  <th className="px-4 py-2 font-medium">Source / medium</th>
                  <th className="px-4 py-2 text-right font-medium">Placed value</th>
                  <th className="px-4 py-2 font-medium">Item statuses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.orders.map((o) => (
                  <tr key={o.order_id}>
                    <td className="px-4 py-2 font-medium text-ink">{o.order_id}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-ink-muted">{formatDateTime(o.order_date)}</td>
                    <td className="px-4 py-2">
                      {o.source} <span className="text-ink-muted">/ {o.medium}</span>
                    </td>
                    <td className="px-4 py-2 text-right tabular">{formatINR(Number(o.placed_value))}</td>
                    <td className="px-4 py-2 text-xs text-ink-soft">{o.line_statuses || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Unavailable>No attributed orders in this period.</Unavailable>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader title="How this is measured" />
        <div className="space-y-1.5 px-4 py-3 text-sm text-ink-soft">
          <p>
            An order is credited to the customer&apos;s most recent website visit with a known source in the {d.rule.lookbackDays} days before ordering (like Google
            Analytics&apos; &quot;last non-direct click&quot;). The source comes from the link&apos;s UTM tags, or else from the site the visitor arrived from: Google and Bing
            are organic search; ChatGPT, Gemini, Perplexity, Copilot and Grok are AI assistants.
          </p>
          <p>
            Visits are tracked from {d.trackingSince ? formatDate(d.trackingSince) : "—"}. Orders placed in the mobile app, or by customers who never visited the website
            logged in, cannot be linked and count as Direct / not attributed. GMV (Delivered) is the value of delivered items, not company revenue.
          </p>
        </div>
      </Card>
    </>
  );
}
