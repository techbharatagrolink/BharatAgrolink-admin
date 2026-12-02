import Link from "next/link";
import { Route, UserRound } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, AxisFrame, Tip, analyticsPage } from "@/components/admin/analytics/analytics-parts";

export const metadata = { title: "Customer Segments" };

/** Suggested action per segment (rules and names come from the API). */
const SEGMENT_ACTIONS = {
  champion: "Reward with early access to offers and request reviews.",
  loyal: "Share new launches and seasonal reminders.",
  new: "Follow up on delivery experience and encourage a second order.",
  repeat: "Send reminders ahead of the next crop season.",
  one_time: "Send a targeted offer to drive the second order.",
  at_risk: "Run a win-back campaign (call / WhatsApp offer).",
  dormant: "Try a seasonal reactivation offer; exclude from paid campaigns if unresponsive.",
  browser: "Highlight offers and free delivery to convert the first order.",
};
const SEGMENT_KEYS = Object.keys(SEGMENT_ACTIONS);
const SORTS = [
  { value: "score", label: "Engagement Score" },
  { value: "revenue", label: "Revenue" },
  { value: "recent", label: "Last Order" },
];
const TONES = { champion: "success", loyal: "success", new: "info", repeat: "info", one_time: "neutral", at_risk: "warning", dormant: "danger", browser: "neutral" };

const href = (segment, sort) => {
  const q = new URLSearchParams();
  if (segment) q.set("segment", segment);
  if (sort && sort !== "score") q.set("sort", sort);
  return `/admin/analytics/customers${q.size ? `?${q}` : ""}`;
};

/** Customer Segments: engagement score, RFM and segment per customer, refreshed automatically. */
export default async function AnalyticsCustomersPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "customers", title: "Customer Segments", description: "Customers grouped by recency, frequency and spend (RFM) and website engagement.", searchParams: sp, range: false });
  if (page.denied) return page.denied;

  const segment = SEGMENT_KEYS.includes(sp.segment) ? sp.segment : undefined;
  const sort = SORTS.some((s) => s.value === sp.sort) ? sp.sort : undefined;
  const result = await loadAnalytics(page.user, "customers", { segment, sort });
  const blocked = AnalyticsLoadState({ result, what: "customer segments" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { totalCustomers, computedAt, segments, scoreDistribution, customers, filter } = result.data;
  const labelOf = Object.fromEntries(segments.map((s) => [s.key, s.label]));
  const active = filter.segment;
  return (
    <>
      {page.header(null)}
      <p className="mb-3 text-xs text-ink-muted">
        {formatNumber(totalCustomers)} customers scored{computedAt ? `, updated ${formatDate(computedAt)}` : ""}. Select a segment to filter the list.
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {segments.map((s) => {
          const on = active === s.key;
          return (
            <Link
              key={s.key}
              href={href(on ? null : s.key, filter.sort)}
              scroll={false}
              aria-pressed={on}
              className={cn("block min-w-0 rounded-xl border bg-surface p-3.5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-line-strong", on ? "border-brand-600 ring-2 ring-brand-600" : "border-line")}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone={TONES[s.key]}>{s.label}</Badge>
                {s.rtoRisk > 0 && <span className="text-[11px] text-danger-ink">{formatNumber(s.rtoRisk)} RTO risk</span>}
              </div>
              <p className="mt-2 text-[22px] font-bold tracking-tight text-ink tabular">{formatNumber(s.customers)}</p>
              <p className="text-xs text-ink-muted">
                {formatINR(s.revenue, { compact: true })} · Avg score {s.avgScore ?? "—"}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-ink-muted">{s.rule}</p>
            </Link>
          );
        })}
      </div>

      <Card className="mt-4">
        <CardHeader
          title={active ? `${labelOf[active]} Customers` : "Top Customers"}
          description="Top 500. Phone numbers and emails are not shown."
          actions={
            <div className="ba-btn-row flex flex-wrap items-center gap-1" role="group" aria-label="Sort by">
              <span className="ba-row-full mr-1 text-xs text-ink-muted">Sort by</span>
              {SORTS.map((s) => {
                const on = (filter.sort ?? "score") === s.value;
                return (
                  <ButtonLink key={s.value} href={href(active, s.value)} scroll={false} size="xs" variant={on ? "primary" : "outline"} aria-pressed={on}>
                    {s.label}
                  </ButtonLink>
                );
              })}
            </div>
          }
        />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "name", label: "Customer Name", render: (r) => r.name || "—", exportValue: (r) => r.name || "" },
            { key: "customerId", label: "Customer ID" },
            { key: "segment", label: "Customer Segment", render: (r) => <Badge tone={TONES[r.segment]}>{labelOf[r.segment] ?? r.segment}</Badge>, exportValue: (r) => labelOf[r.segment] ?? r.segment },
            { key: "score", label: "Engagement Score (0–100)", render: (r) => formatNumber(r.score) },
            { key: "rfm", label: "RFM Score (Recency · Frequency · Spend)", render: (r) => r.rfm ?? "—" },
            { key: "orders", label: "Total Orders", render: (r) => formatNumber(r.orders) },
            { key: "revenue", label: "Total Spend (₹)", render: (r) => formatINR(r.revenue) },
            { key: "lastOrderAt", label: "Last Order Date", render: (r) => (r.lastOrderAt ? `${formatDate(r.lastOrderAt)} (${formatNumber(r.recencyDays)} days ago)` : "—"), exportValue: (r) => r.lastOrderAt ?? "" },
            { key: "rtoOrders", label: "Returned to Origin (RTO)", render: (r) => (r.rtoRisk ? <span className="font-medium text-danger-ink">{formatNumber(r.rtoOrders)} · High risk</span> : formatNumber(r.rtoOrders)), exportValue: (r) => r.rtoOrders },
            {
              key: "view",
              label: "Action",
              export: false,
              render: (r) => (
                <span className="flex flex-wrap items-center gap-1.5">
                  <ButtonLink href={`/admin/analytics/visitors/${encodeURIComponent(r.customerId)}`} variant="outline" size="xs" title="See this customer's visits, actions and orders">
                    <Route className="size-3.5" aria-hidden />
                    Journey
                  </ButtonLink>
                  {r.appUserId && (
                    <ButtonLink href={`/admin/customers/${r.appUserId}`} variant="ghost" size="xs" title="Open customer details">
                      <UserRound className="size-3.5" aria-hidden />
                      View
                    </ButtonLink>
                  )}
                </span>
              ),
            },
          ]}
          rows={customers.map((c) => ({ id: c.customerId, ...c }))}
          empty="No customers in this segment."
          exportName={page.exportable ? `customers-${active ?? "top"}` : undefined}
        />
        {active && <Tip>{SEGMENT_ACTIONS[active]}</Tip>}
      </Card>

      <Card className="mt-4">
        <CardHeader title="Engagement Score Distribution" description="How many customers fall in each score band. Score 0–100 = purchase behaviour (RFM, up to 70) + website activity in the last 30 days (up to 30)." />
        <CardBody>
          <AxisFrame y="Number of Customers" x="Engagement Score Band (0 = least engaged, 100 = most engaged)">
            <BarChart data={scoreDistribution.map((d) => ({ label: d.range, customers: d.customers }))} series={[{ key: "customers", label: "Customers", color: "#3b82f6" }]} label="Customers by engagement score" empty="No customers scored yet." />
          </AxisFrame>
        </CardBody>
      </Card>
    </>
  );
}
