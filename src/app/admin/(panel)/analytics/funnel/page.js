import { ExternalLink, PackagePlus } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { storefrontUrl } from "@/lib/site";
import { formatNumber, formatPercent } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/page";
import { ButtonLink } from "@/components/ui/button";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, DEVICE_LABELS, ISSUE_LABELS, ISSUE_TIPS, RangeNote, Tip, TrackingNote, analyticsPage, rangeParams } from "@/components/admin/analytics/analytics-parts";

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
  const biggest = steps.slice(1).reduce((worst, s) => (s.dropOff != null && s.dropOff > (worst?.dropOff ?? -1) ? s : worst), null);
  return (
    <>
      {page.header(range)}
      <RangeNote range={{ ...range, comparison: null }} />
      <TrackingNote range={range} since={trackingSince} what="The funnel, website issues and searches" />

      <Card>
        <CardHeader title="Funnel" description="Sessions that reached each step (a session counts at every step it reached that day)." />
        <CardBody>
          {top === 0 ? (
            <p className="text-sm text-ink-muted">No sessions in this period.</p>
          ) : (
            <ol className="space-y-3">
              {steps.map((s, i) => (
                <li key={s.key}>
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">
                      {i + 1}. {STEP_LABELS[s.key] ?? s.label}
                    </span>
                    <span className="text-ink-soft tabular">
                      {formatNumber(s.sessions)} · {formatPercent(s.ofVisits)} of sessions
                      {s.fromPrevious != null && ` · ${formatPercent(s.fromPrevious)} from previous step`}
                      {s.dropOff ? <span className="text-danger-ink"> · {formatNumber(s.dropOff)} drop-off</span> : ""}
                    </span>
                  </div>
                  <ProgressBar value={s.sessions} max={top} tone={s.key === "purchase" ? "brand" : "info"} label={`${STEP_LABELS[s.key]}: ${formatNumber(s.sessions)} sessions`} />
                </li>
              ))}
            </ol>
          )}
        </CardBody>
        {biggest?.dropOff > 0 && <Tip>The largest drop-off is before {STEP_LABELS[biggest.key]} ({formatNumber(biggest.dropOff)} sessions); improving this step has the biggest impact on orders.</Tip>}
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Customer Issues" description="Failures and dead ends, most frequent first." />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "type", label: "Issue Type", wrap: true, render: (r) => ISSUE_LABELS[r.type] ?? r.type, exportValue: (r) => ISSUE_LABELS[r.type] ?? r.type },
              { key: "occurrences", label: "Times Occurred", render: (r) => formatNumber(r.occurrences) },
              { key: "top", label: "Most Affected (Top 3)", wrap: true, render: (r) => r.top.slice(0, 3).map((t) => `${t.key} (${t.occurrences})`).join(", "), exportValue: (r) => r.top.map((t) => `${t.key} (${t.occurrences})`).join("; ") },
              { key: "tip", label: "Suggested Action", wrap: true, render: (r) => ISSUE_TIPS[r.type] ?? "—", exportValue: (r) => ISSUE_TIPS[r.type] ?? "" },
            ]}
            rows={issues.map((i) => ({ id: i.type, ...i }))}
            empty="No issues recorded in this period."
            exportName={page.exportable ? "customer-issues" : undefined}
          />
        </Card>
        <Card>
          <CardHeader title="Zero-Result Searches" description="Search terms that returned no products." />
          <MiniTable selectable remember={false} columnsButton
            columns={[
              { key: "term", label: "Search Term" },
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
      </div>

      <Card className="mt-4">
        <CardHeader title="Funnel by Device" />
        <MiniTable selectable remember={false} columnsButton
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
          rows={byDevice.map((d) => ({ id: d.device, ...d }))}
          empty="No sessions in this period."
          exportName={page.exportable ? "funnel-by-device" : undefined}
        />
      </Card>
    </>
  );
}
