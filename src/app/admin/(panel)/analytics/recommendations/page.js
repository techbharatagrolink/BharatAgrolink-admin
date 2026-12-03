import Link from "next/link";
import { ArrowRight, Eye, IndianRupee, MousePointerClick, Percent, Search, ShoppingCart, Sparkles, UserRound } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDateTime, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LineChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, AxisFrame, RangeNote, Tip, analyticsPage, rangeParams } from "@/components/admin/analytics/analytics-parts";
import { KpiTiles } from "@/components/admin/analytics/kpi-tiles";
import { SectionTabs } from "@/components/admin/analytics/section-tabs";

export const metadata = { title: "Recommendations" };

const productHref = (id) => `/admin/products/${encodeURIComponent(id)}`;
const ratio = (v) => (v == null ? "—" : formatPercent(v * 100));

function ProductCell({ p }) {
  if (!p?.id) return "—";
  return (
    <Link href={productHref(p.id)} className="font-medium text-brand-700 hover:underline" title="Open product">
      {p.name || p.id}
    </Link>
  );
}

const inputClass = "h-9 w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-brand-600";

/** Recommendations: how the website's recommendation rails perform, the product pairs behind them, and a preview. */
export default async function RecommendationsPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({
    screen: "recommendations",
    title: "Recommendations",
    description: "Performance of the website's recommendation rails, the product pairs behind them, and a preview for any product or visitor.",
    searchParams: sp,
  });
  if (page.denied) return page.denied;

  const productQ = typeof sp.product === "string" ? sp.product.trim().slice(0, 300) : "";
  const visitorQ = typeof sp.visitor === "string" ? sp.visitor.trim().slice(0, 100) : "";
  const [result, preview] = await Promise.all([
    loadAnalytics(page.user, "recommendations", rangeParams(sp)),
    productQ.length >= 2 || visitorQ ? loadAnalytics(page.user, "recommendations/preview", visitorQ ? { visitor: visitorQ } : { product: productQ }) : Promise.resolve(null),
  ]);
  const blocked = AnalyticsLoadState({ result, what: "recommendations" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, totals, rails, trend, trendBy, coverage, topBought, topViewed, computed } = result.data;
  const keep = new URLSearchParams({ from: range.from, to: range.to });
  // One day: hour by hour (no link). Longer periods: a day's point opens that day, hour by hour.
  const byHour = trendBy === "hour";
  // label: MM-DD from the day when the API did not send one (an API version without labels).
  const trendData = byHour ? trend : trend.map((d) => ({ ...d, label: d.label ?? String(d.day).slice(5), href: `/admin/analytics/recommendations?from=${d.day}&to=${d.day}` }));
  const pv = preview?.data;

  return (
    <>
      {page.header(range)}
      <RangeNote range={{ ...range, comparison: null }} />

      <KpiTiles
        cols={5}
        items={[
          { label: "Times Shown", value: formatNumber(totals.shown), icon: Eye, tone: "info", hint: "Rails seen by visitors" },
          { label: "Product Clicks", value: formatNumber(totals.clicks), icon: MousePointerClick, tone: "info", hint: "Clicks on a recommended product" },
          { label: "Click Rate", value: totals.clickRate == null ? "—" : formatPercent(totals.clickRate), icon: Percent, tone: "brand", hint: "Clicks ÷ times shown" },
          { label: "Added to Cart", value: formatNumber(totals.carted), icon: ShoppingCart, tone: "warning", hint: totals.cartRate == null ? "After a click, same visit" : `${formatPercent(totals.cartRate)} of clicks` },
          { label: "Orders After a Click", value: formatNumber(totals.ordered), icon: IndianRupee, tone: "success", hint: `${formatINR(totals.orderValue)} order value` },
        ]}
      />

      {/* Shown -> clicked -> added to cart -> ordered, with the rate between each step. */}
      <Card className="mt-4 p-3 sm:p-4">
        <ol className="grid grid-cols-2 gap-2 sm:flex sm:items-stretch sm:gap-0">
          {[
            { label: "Shown", value: totals.shown },
            { label: "Clicked", value: totals.clicks, rate: totals.shown ? (totals.clicks / totals.shown) * 100 : null },
            { label: "Added to cart", value: totals.carted, rate: totals.clicks ? (totals.carted / totals.clicks) * 100 : null },
            { label: "Ordered", value: totals.ordered, rate: totals.clicks ? (totals.ordered / totals.clicks) * 100 : null, rateOf: "of clicks" },
          ].map((st, i) => (
            <li key={st.label} className="flex min-w-0 flex-1 items-center gap-2">
              {i > 0 && (
                <span className="hidden shrink-0 flex-col items-center px-1 text-[10px] text-ink-muted sm:flex">
                  <ArrowRight className="size-4" aria-hidden />
                  {st.rate != null && formatPercent(st.rate)}
                </span>
              )}
              <span className="min-w-0 flex-1 rounded-lg bg-surface-muted px-3 py-2">
                <span className="block text-xs text-ink-muted">{st.label}</span>
                <span className="block text-lg font-bold text-ink tabular">{formatNumber(st.value)}</span>
                {i > 0 && st.rate != null && <span className="block text-[11px] text-ink-muted sm:hidden">{formatPercent(st.rate)} {st.rateOf ?? "of previous"}</span>}
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <SectionTabs
        initial={pv || preview ? "preview" : undefined}
        tabs={[
          { key: "rails", label: "Rail Performance", count: rails.length, content: (
      <Card>
        <CardHeader title="Rail Performance" description="Each recommendation rail on the website, for the selected period." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "label", label: "Recommendation Rail", render: (r) => <span className="font-medium text-ink">{r.label}</span>, exportValue: (r) => r.label },
            { key: "where", label: "Shown On", render: (r) => r.where },
            { key: "shown", label: "Times Shown", render: (r) => formatNumber(r.shown) },
            { key: "shownVisitors", label: "Visitors Reached", render: (r) => formatNumber(r.shownVisitors) },
            { key: "clicks", label: "Clicks", render: (r) => formatNumber(r.clicks) },
            { key: "clickRate", label: "Click Rate", render: (r) => (r.clickRate == null ? "—" : formatPercent(r.clickRate)), exportValue: (r) => r.clickRate ?? "" },
            { key: "carted", label: "Added to Cart", render: (r) => formatNumber(r.carted) },
            { key: "cartRate", label: "Cart Rate", render: (r) => (r.cartRate == null ? "—" : formatPercent(r.cartRate)), exportValue: (r) => r.cartRate ?? "" },
            { key: "ordered", label: "Orders After Click", render: (r) => (r.ordered ? <span className="font-medium text-success-ink">{formatNumber(r.ordered)}</span> : "0"), exportValue: (r) => r.ordered },
            { key: "orderValue", label: "Order Value", render: (r) => formatINR(r.orderValue), exportValue: (r) => r.orderValue },
          ]}
          rows={rails.map((r) => ({ id: r.key, ...r }))}
          empty="No recommendation rails yet."
          exportName={page.exportable ? "recommendation-rails" : undefined}
        />
        <Tip>
          A low click rate means the suggestions are not relevant enough; a high click rate with few cart adds usually points to price or stock. Added to
          Cart counts the same product added in the same visit after the click; Orders After Click counts visits that ended in an order.
        </Tip>
      </Card>
) },
          { key: "trend", label: byHour ? "Hourly Trend" : "Daily Trend", content: (
      <Card>
        <CardHeader
          title={byHour ? "Hourly Trend" : "Daily Trend"}
          description={
            byHour
              ? "Times the recommendation rows were shown and clicked, per hour (IST). Hover or tap a point to see the numbers."
              : "Times the recommendation rows were shown and clicked, per day. Hover or tap a point to see the numbers; click it to see that day hour by hour."
          }
        />
        <CardBody>
          <AxisFrame x={byHour ? "Hour of the day (IST)" : "Date (MM-DD)"} y="Number of Times">
            <LineChart
              data={trendData}
              series={[
                { key: "shown", label: "Times Shown", color: "#3b82f6" },
                { key: "clicks", label: "Clicks", color: "#10b981" },
              ]}
              label={byHour ? "Recommendation rows shown and clicked by hour" : "Recommendation rows shown and clicked by day"}
              empty="No recommendation activity in this period."
              dots
              hrefKey={byHour ? undefined : "href"}
              linkHint="Click to see this day hour by hour"
            />
          </AxisFrame>
        </CardBody>
      </Card>
) },
          { key: "preview", label: "Preview", content: (
      <Card className="scroll-mt-24" id="preview">
        <CardHeader title="Preview Recommendations" description="See what the website recommends for a product, or for a visitor / customer, and why." />
        <div className="grid gap-3 border-b border-line px-4 py-3 lg:grid-cols-2">
          <form method="get" action="/admin/analytics/recommendations#preview" className="flex items-end gap-2">
            <input type="hidden" name="from" value={range.from} />
            <input type="hidden" name="to" value={range.to} />
            <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
              Product
              <input name="product" defaultValue={productQ} placeholder="Product name, product ID or product link" className={inputClass} />
            </label>
            <Button type="submit" size="md" variant="primary">
              <Search className="size-4" aria-hidden />
              Preview
            </Button>
          </form>
          <form method="get" action="/admin/analytics/recommendations#preview" className="flex items-end gap-2">
            <input type="hidden" name="from" value={range.from} />
            <input type="hidden" name="to" value={range.to} />
            <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
              Visitor / Customer
              <input name="visitor" defaultValue={visitorQ} placeholder="Customer ID or visitor ID (from Visitor Journey)" className={inputClass} />
            </label>
            <Button type="submit" size="md" variant="outline">
              <UserRound className="size-4" aria-hidden />
              Preview
            </Button>
          </form>
        </div>

        {!preview && <p className="px-4 py-6 text-center text-sm text-ink-muted">Search a product or a visitor above to preview their recommendations.</p>}
        {preview?.error && (
          <div className="p-4">
            <Notice tone="warning" title="Preview not available">
              {preview.error.message}
            </Notice>
          </div>
        )}

        {pv?.mode === "product" && !pv.product && (
          <div className="px-4 py-4 text-sm">
            {pv.matches?.length ? (
              <>
                <p className="mb-2 text-ink-soft">Several products match “{productQ}”. Choose one:</p>
                <div className="flex flex-wrap gap-2">
                  {pv.matches.map((m) => (
                    <ButtonLink key={m.id} href={`/admin/analytics/recommendations?${keep}&product=${encodeURIComponent(m.id)}#preview`} variant="outline" size="xs">
                      {m.name || m.id}
                    </ButtonLink>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-center text-ink-muted">No active product matches “{productQ}”.</p>
            )}
          </div>
        )}

        {pv?.mode === "product" && pv.product && (
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="size-4 text-brand-700" aria-hidden />
              <span className="text-sm text-ink-soft">Recommendations for</span>
              <ProductCell p={pv.product} />
              {pv.product.active === false ? (
                <Badge tone="warning">Not active on the website: its product page and rails are not shown</Badge>
              ) : (
                <>
                  <Badge tone="info">{formatNumber(pv.website.boughtTogether.length)} shown in “Customers Also Bought”</Badge>
                  <Badge tone="info">{formatNumber(pv.website.viewedTogether.length)} shown in “Customers Also Viewed”</Badge>
                </>
              )}
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-line">
                <p className="border-b border-line px-3 py-2 text-sm font-semibold text-ink">Bought Together (same orders, last 365 days)</p>
                <MiniTable selectable remember={false} columnsButton
                  columns={[
                    { key: "name", label: "Product", render: (r) => <ProductCell p={r} />, exportValue: (r) => r.name ?? r.id },
                    { key: "together", label: "Orders Together", render: (r) => formatNumber(r.together) },
                    { key: "confidence", label: "Also Bought Rate", render: (r) => ratio(r.confidence), exportValue: (r) => r.confidence },
                    { key: "lift", label: "Lift", render: (r) => r.lift.toFixed(2) },
                    { key: "onWebsite", label: "On Website", render: (r) => (r.onWebsite ? <Badge tone="success">Shown</Badge> : <Badge tone="neutral">Out of stock / hidden</Badge>), exportValue: (r) => (r.onWebsite ? "Shown" : "Not shown") },
                  ]}
                  rows={pv.boughtTogether.map((r) => ({ ...r }))}
                  empty="Not yet bought together with other products (needs 2+ orders with both)."
                />
              </div>
              <div className="min-w-0 rounded-lg border border-line">
                <p className="border-b border-line px-3 py-2 text-sm font-semibold text-ink">Viewed Together (same visitors, last 90 days)</p>
                <MiniTable selectable remember={false} columnsButton
                  columns={[
                    { key: "name", label: "Product", render: (r) => <ProductCell p={r} />, exportValue: (r) => r.name ?? r.id },
                    { key: "visitors", label: "Shared Visitors", render: (r) => formatNumber(r.visitors) },
                    { key: "onWebsite", label: "On Website", render: (r) => (r.onWebsite ? <Badge tone="success">Shown</Badge> : <Badge tone="neutral">Out of stock / hidden</Badge>), exportValue: (r) => (r.onWebsite ? "Shown" : "Not shown") },
                  ]}
                  rows={pv.viewedTogether.map((r) => ({ ...r }))}
                  empty="Not yet viewed together with other products (needs 2+ visitors who viewed both)."
                />
              </div>
            </div>
          </div>
        )}

        {pv?.mode === "visitor" && (
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Sparkles className="size-4 text-brand-700" aria-hidden />
              <span className="text-ink-soft">Recommended for</span>
              <span className="font-medium text-ink">{pv.visitor.type === "customer" ? `Customer ${pv.visitor.id}` : `Visitor ${pv.visitor.id}`}</span>
              <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(pv.visitor.linkedCustomerId || pv.visitor.id)}`} variant="outline" size="xs">
                View Journey
              </ButtonLink>
              {pv.basis === "none" && <Badge tone="neutral">No browsing or order history yet: the Recommended for You row is hidden for this visitor</Badge>}
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-line">
                <p className="border-b border-line px-3 py-2 text-sm font-semibold text-ink">Interests (what the suggestions are based on)</p>
                <MiniTable selectable remember={false} columnsButton
                  columns={[
                    { key: "name", label: "Product", render: (r) => <ProductCell p={r} />, exportValue: (r) => r.name ?? r.id },
                    { key: "weight", label: "Interest Score", render: (r) => r.weight.toFixed(2), exportValue: (r) => r.weight },
                    { key: "ordered", label: "Ordered", render: (r) => (r.ordered ? <Badge tone="success">Yes</Badge> : "No"), exportValue: (r) => (r.ordered ? "Yes" : "No") },
                  ]}
                  rows={pv.interests.map((r) => ({ ...r }))}
                  empty="No products viewed, carted or ordered in the last 60 days."
                />
              </div>
              <div className="min-w-0 rounded-lg border border-line">
                <p className="border-b border-line px-3 py-2 text-sm font-semibold text-ink">Recommended for You (as shown on the home page)</p>
                <MiniTable selectable remember={false} columnsButton
                  columns={[
                    { key: "name", label: "Product", render: (r) => <ProductCell p={r} />, exportValue: (r) => r.name ?? r.id },
                    { key: "price", label: "Price", render: (r) => formatINR(r.price), exportValue: (r) => r.price },
                  ]}
                  rows={pv.forYou.map((r) => ({ ...r }))}
                  empty="Nothing to recommend yet."
                />
              </div>
            </div>
          </div>
        )}
        <Tip>
          Products ordered together appear in “Customers Also Bought”; products viewed by the same visitors in “Customers Also Viewed”. Only in-stock products
          are shown on the website. A visitor’s own suggestions use what they viewed, carted and ordered, with recent actions counting more.
        </Tip>
      </Card>
) },
          { key: "pairs", label: "Product Pairs", count: topBought.length + topViewed.length, content: (
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Top Bought-Together Pairs" description="Products most often placed in the same order (last 365 days)." />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "a", label: "Product", render: (r) => <ProductCell p={r.a} />, exportValue: (r) => r.a.name ?? r.a.id },
              { key: "b", label: "Bought With", render: (r) => <ProductCell p={r.b} />, exportValue: (r) => r.b.name ?? r.b.id },
              { key: "together", label: "Orders Together", render: (r) => formatNumber(r.together) },
              { key: "lift", label: "Lift", render: (r) => r.lift.toFixed(2) },
              {
                key: "open",
                label: "Actions",
                export: false,
                render: (r) => (
                  <ButtonLink href={`/admin/analytics/recommendations?${keep}&product=${encodeURIComponent(r.a.id)}#preview`} variant="outline" size="xs">
                    Preview
                  </ButtonLink>
                ),
              },
            ]}
            rows={topBought.map((r) => ({ id: `${r.a.id}-${r.b.id}`, ...r }))}
            empty="No product pairs yet (needs 2+ orders containing both products)."
            exportName={page.exportable ? "bought-together-pairs" : undefined}
          />
          <Tip>Use strong pairs for combo offers and bundles; Lift above 1 means the products sell together more often than by chance.</Tip>
        </Card>
        <Card>
          <CardHeader title="Top Viewed-Together Pairs" description="Products most often viewed by the same visitors (last 90 days)." />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "a", label: "Product", render: (r) => <ProductCell p={r.a} />, exportValue: (r) => r.a.name ?? r.a.id },
              { key: "b", label: "Viewed With", render: (r) => <ProductCell p={r.b} />, exportValue: (r) => r.b.name ?? r.b.id },
              { key: "visitors", label: "Shared Visitors", render: (r) => formatNumber(r.visitors) },
              {
                key: "open",
                label: "Actions",
                export: false,
                render: (r) => (
                  <ButtonLink href={`/admin/analytics/recommendations?${keep}&product=${encodeURIComponent(r.a.id)}#preview`} variant="outline" size="xs">
                    Preview
                  </ButtonLink>
                ),
              },
            ]}
            rows={topViewed.map((r) => ({ id: `${r.a.id}-${r.b.id}`, ...r }))}
            empty="No pairs yet (needs 2+ visitors who viewed both products)."
            exportName={page.exportable ? "viewed-together-pairs" : undefined}
          />
          <Tip>Products compared often but rarely bought together are alternatives: check their prices and stock side by side.</Tip>
        </Card>
      </div>
) },
          { key: "coverage", label: "Data Coverage", content: (
      <StatGrid className="xl:grid-cols-4">
        <StatCard label="Products with Bought-Together Data" value={formatNumber(coverage.productsWithBoughtTogether)} icon={ShoppingCart} tone="neutral" hint={`${formatNumber(coverage.boughtPairs)} product pairs`} />
        <StatCard label="Products with Viewed-Together Data" value={formatNumber(coverage.productsWithViewedTogether)} icon={Eye} tone="neutral" hint={`${formatNumber(coverage.viewedPairs)} product pairs`} />
        <StatCard label="Bought-Together Updated" value={computed.affinityAt ? formatDateTime(computed.affinityAt) : "—"} icon={Sparkles} tone="neutral" hint="Rebuilt every 15 minutes" />
        <StatCard label="Viewed-Together Updated" value={computed.coviewsAt ? formatDateTime(computed.coviewsAt) : "—"} icon={Sparkles} tone="neutral" hint="Rebuilt every 15 minutes" />
      </StatGrid>
) },
        ]}
      />
    </>
  );
}
