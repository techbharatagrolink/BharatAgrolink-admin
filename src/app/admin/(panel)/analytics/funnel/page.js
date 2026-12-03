import { ExternalLink, MousePointerClick, PackagePlus, Percent, SearchX, ShoppingCart, TrendingDown, TriangleAlert } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { storefrontUrl } from "@/lib/site";
import { formatNumber, formatPercent } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, DEVICE_LABELS, ISSUE_LABELS, ISSUE_TIPS, RangeNote, Tip, TrackingNote, analyticsPage, rangeParams } from "@/components/admin/analytics/analytics-parts";
import { Insight, KpiTiles } from "@/components/admin/analytics/kpi-tiles";
import { SectionTabs } from "@/components/admin/analytics/section-tabs";
import { cn } from "@/lib/utils";

export const metadata = { title: "Conversion Funnel" };

const STEP_LABELS = {
  sessions: "Sessions",
  product_view: "Product View",
  add_to_cart: "Add to Cart",
  begin_checkout: "Checkout Started",
  payment_attempt: "Payment Attempted",
  purchase: "Order Placed",
};

const searchHref = (term) => `${storefrontUrl.replace(/\/+$/, "")}/products?q=${encodeURIComponent(term)}`;

/** Conversion Funnel: sessions reaching each step, drop-off, customer issues and zero-result searches. */
export default async function AnalyticsFunnelPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "funnel", title: "Conversion Funnel", description: "Sessions at each step from visit to order, with drop-off and the issues customers faced.", searchParams: sp });
  if (page.denied) return page.denied;

  const result = await loadAnalytics(page.user, "funnel", rangeParams(sp));
  const blocked = AnalyticsLoadState({ result, what: "the conversion funnel" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { range, trackingSince, steps, byDevice, issues, zeroResultSearches } = result.data;
  const top = steps[0]?.sessions || 0;
  const orders = steps.find((s) => s.key === "purchase")?.sessions ?? 0;
  const carts = steps.find((s) => s.key === "add_to_cart")?.sessions ?? 0;
  const biggest = steps.slice(1).reduce((worst, s) => (s.dropOff != null && s.dropOff > (worst?.dropOff ?? -1) ? s : worst), null);
  const issueTotal = issues.reduce((t, i) => t + i.occurrences, 0);

  return (
    <>
      {page.header(range)}
      <RangeNote range={{ ...range, comparison: null }} />
      <TrackingNote range={range} since={trackingSince} what="The funnel, website issues and searches" />

      <KpiTiles
        items={[
          { label: "Sessions", value: formatNumber(top), icon: MousePointerClick, tone: "info", hint: "Visits in this period" },
          { label: "Added to Cart", value: formatNumber(carts), icon: ShoppingCart, tone: "warning", hint: top ? `${formatPercent((carts / top) * 100)} of sessions` : undefined },
          { label: "Orders Placed", value: formatNumber(orders), icon: Percent, tone: "success", hint: top ? `${formatPercent((orders / top) * 100)} conversion` : undefined },
          { label: "Customer Issues", value: formatNumber(issueTotal), icon: TriangleAlert, tone: issueTotal ? "danger" : "neutral", hint: `${formatNumber(zeroResultSearches.length)} zero-result search terms` },
        ]}
      />

      {biggest?.dropOff > 0 && (
        <div className="mt-3">
          <Insight icon={TrendingDown} tone="warning" title={`Biggest drop-off: before ${STEP_LABELS[biggest.key]}`}>
            {formatNumber(biggest.dropOff)} sessions stopped here. Improving this step has the biggest impact on orders.
          </Insight>
        </div>
      )}

      {/* The funnel: one row per step with its share of sessions; under each name, how many carried on and dropped. */}
      <Card className="mt-4">
        <CardHeader title="Funnel" description="Sessions that reached each step (a session counts at every step it reached that day). The bar shows the share of all sessions." />
        <CardBody>
          {top === 0 ? (
            <p className="text-sm text-ink-muted">No sessions in this period.</p>
          ) : (
            <ol className="divide-y divide-line">
              {steps.map((s, i) => {
                const share = top ? (s.sessions / top) * 100 : 0;
                const worst = biggest?.key === s.key && s.dropOff > 0;
                const last = s.key === "purchase";
                return (
                  <li key={s.key} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[2rem_11rem_minmax(0,1fr)_8rem]">
                    <span className={cn("flex size-8 items-center justify-center rounded-full text-sm font-semibold", last ? "bg-brand-600 text-brand-fg" : worst ? "bg-danger-bg text-danger-ink" : "bg-info-bg text-info-ink")}>{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{STEP_LABELS[s.key] ?? s.label}</span>
                      {i > 0 && (
                        <span className={cn("block text-[11px]", worst ? "font-medium text-danger-ink" : "text-ink-muted")}>
                          {s.fromPrevious != null ? `${formatPercent(s.fromPrevious)} of previous` : ""}
                          {s.dropOff ? ` · −${formatNumber(s.dropOff)}` : ""}
                          {worst ? " · biggest drop" : ""}
                        </span>
                      )}
                    </span>
                    <span className="col-span-3 col-start-2 h-2.5 overflow-hidden rounded-full bg-neutral-bg sm:col-span-1 sm:col-start-auto" aria-hidden>
                      <span className={cn("block h-full rounded-full", last ? "bg-brand-600" : worst ? "bg-danger" : "bg-info-ink")} style={{ width: `${s.sessions ? Math.max(1.5, share) : 0}%` }} />
                    </span>
                    <span className="row-start-1 text-right sm:row-start-auto" title={`${formatNumber(s.sessions)} sessions`}>
                      <span className="block text-base font-bold text-ink tabular">{formatNumber(s.sessions)}</span>
                      <span className="block text-[11px] text-ink-muted tabular">{formatPercent(s.ofVisits)} of sessions</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </CardBody>
      </Card>

      <SectionTabs
        tabs={[
          {
            key: "issues",
            label: "Customer Issues",
            count: issues.length,
            content: (
              <Card>
                <CardHeader title="Customer Issues" description="Failures and dead ends, most frequent first." />
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
                  columns={[
                    { key: "type", label: "Issue Type", wrap: true, render: (r) => ISSUE_LABELS[r.type] ?? r.type, exportValue: (r) => ISSUE_LABELS[r.type] ?? r.type },
                    {
                      key: "occurrences",
                      label: "Times Occurred",
                      render: (r) => (
                        <span className="flex items-center gap-2">
                          <span className="w-10 text-right tabular">{formatNumber(r.occurrences)}</span>
                          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-bg" aria-hidden>
                            <span className="block h-full rounded-full bg-danger" style={{ width: `${issueTotal ? Math.max(4, (r.occurrences / issues[0].occurrences) * 100) : 0}%` }} />
                          </span>
                        </span>
                      ),
                      exportValue: (r) => r.occurrences,
                    },
                    { key: "top", label: "Most Affected (Top 3)", wrap: true, render: (r) => r.top.slice(0, 3).map((t) => `${t.key} (${t.occurrences})`).join(", "), exportValue: (r) => r.top.map((t) => `${t.key} (${t.occurrences})`).join("; ") },
                    { key: "tip", label: "Suggested Action", wrap: true, render: (r) => <span className="text-xs text-ink-soft">{ISSUE_TIPS[r.type] ?? "—"}</span>, exportValue: (r) => ISSUE_TIPS[r.type] ?? "" },
                  ]}
                  rows={issues.map((i) => ({ id: i.type, ...i }))}
                  empty="No issues recorded in this period."
                  exportName={page.exportable ? "customer-issues" : undefined}
                />
              </Card>
            ),
          },
          {
            key: "searches",
            label: "Zero-Result Searches",
            count: zeroResultSearches.length,
            content: (
              <Card>
                <CardHeader title="Zero-Result Searches" description="Search terms that returned no products: demand you are not meeting yet." />
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
                  columns={[
                    { key: "term", label: "Search Term", render: (r) => <span className="inline-flex items-center gap-1.5 font-medium text-ink"><SearchX className="size-3.5 text-ink-muted" aria-hidden />{r.term}</span>, exportValue: (r) => r.term },
                    { key: "searches", label: "Times Searched", render: (r) => formatNumber(r.searches) },
                    { key: "visitors", label: "Unique Visitors", render: (r) => formatNumber(r.visitors) },
                    {
                      key: "actions",
                      label: "Actions",
                      export: false,
                      render: (r) => (
                        <span className="flex flex-wrap items-center gap-1.5">
                          <ButtonLink href={searchHref(r.term)} target="_blank" rel="noopener noreferrer" variant="outline" size="xs" title={`Open the storefront search for “${r.term}” in a new tab`}>
                            <ExternalLink className="size-3.5" aria-hidden />
                            View on Website
                          </ButtonLink>
                          <ButtonLink href="/admin/products/new" variant="ghost" size="xs" title="Add a new product">
                            <PackagePlus className="size-3.5" aria-hidden />
                            Add Product
                          </ButtonLink>
                        </span>
                      ),
                    },
                  ]}
                  rows={zeroResultSearches.map((z) => ({ id: z.term, ...z }))}
                  empty="No zero-result searches in this period."
                  exportName={page.exportable ? "zero-result-searches" : undefined}
                />
                <Tip>Add missing terms as product keywords, or consider listing products that are frequently searched for.</Tip>
              </Card>
            ),
          },
          {
            key: "devices",
            label: "By Device",
            count: byDevice.length,
            content: (
              <div className="space-y-3">
                {byDevice.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {byDevice.map((dv) => {
                      const rate = dv.sessions ? (dv.purchase / dv.sessions) * 100 : null;
                      return (
                        <div key={dv.device} className="rounded-xl border border-line bg-surface p-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-medium text-ink">{DEVICE_LABELS[dv.device] ?? dv.device}</span>
                            <span className="text-xs text-ink-muted tabular">{formatNumber(dv.sessions)} sessions</span>
                          </div>
                          <p className="mt-1 text-2xl font-bold text-ink tabular">{rate == null ? "—" : formatPercent(rate)}</p>
                          <p className="text-[11px] text-ink-muted">
                            converted to an order · {formatNumber(dv.purchase)} orders · {formatNumber(dv.add_to_cart)} cart adds
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
                <Card>
                  <CardHeader title="Funnel by Device" />
                  <MiniTable
                    selectable
                    remember={false}
                    columnsButton
                    columns={[
                      { key: "device", label: "Device Type", render: (r) => DEVICE_LABELS[r.device] ?? r.device, exportValue: (r) => DEVICE_LABELS[r.device] ?? r.device },
                      { key: "sessions", label: "Sessions", render: (r) => formatNumber(r.sessions) },
                      { key: "product_view", label: "Product View", render: (r) => formatNumber(r.product_view) },
                      { key: "add_to_cart", label: "Add to Cart", render: (r) => formatNumber(r.add_to_cart) },
                      { key: "begin_checkout", label: "Checkout Started", render: (r) => formatNumber(r.begin_checkout) },
                      { key: "payment_attempt", label: "Payment Attempted", render: (r) => formatNumber(r.payment_attempt) },
                      { key: "purchase", label: "Order Placed", render: (r) => formatNumber(r.purchase) },
                      { key: "rate", label: "Session-to-Order Rate (%)", render: (r) => formatPercent(r.sessions ? (r.purchase / r.sessions) * 100 : null), exportValue: (r) => (r.sessions ? Math.round((r.purchase / r.sessions) * 10000) / 100 : "") },
                    ]}
                    rows={byDevice.map((dv) => ({ id: dv.device, ...dv }))}
                    empty="No sessions in this period."
                    exportName={page.exportable ? "funnel-by-device" : undefined}
                  />
                </Card>
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
