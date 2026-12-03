import Link from "next/link";
import { Lightbulb, Route, UserRound, X } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BarChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, AxisFrame, analyticsPage } from "@/components/admin/analytics/analytics-parts";
import { Insight } from "@/components/admin/analytics/kpi-tiles";
import { SectionTabs } from "@/components/admin/analytics/section-tabs";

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
const BAR = { success: "bg-success-ink", info: "bg-info-ink", neutral: "bg-ink-muted", warning: "bg-warning-ink", danger: "bg-danger" };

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
  const activeSeg = segments.find((s) => s.key === active);
  const totalSeg = segments.reduce((t, s) => t + s.customers, 0) || 1;

  return (
    <>
      {page.header(null)}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span>
          <b className="text-ink tabular">{formatNumber(totalCustomers)}</b> customers scored{computedAt ? `, updated ${formatDate(computedAt)}` : ""}. Click a segment to see its customers.
        </span>
        {active && (
          <Link href={href(null, filter.sort)} scroll={false} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 font-medium text-ink-soft hover:text-ink">
            {labelOf[active]} <X className="size-3" aria-label="Show all segments" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {segments.map((s) => {
          const on = active === s.key;
          const share = Math.round((s.customers / totalSeg) * 100);
          return (
            <Link
              key={s.key}
              href={href(on ? null : s.key, filter.sort)}
              scroll={false}
              aria-pressed={on}
              title={s.rule}
              className={cn(
                "block min-w-0 rounded-xl border bg-surface p-3 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-line-strong",
                on ? "border-brand-600 ring-2 ring-brand-600" : "border-line",
                active && !on && "opacity-60 hover:opacity-100",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone={TONES[s.key]}>{s.label}</Badge>
                <span className="text-xs text-ink-muted tabular">{share}%</span>
              </div>
              <p className="mt-2 text-xl font-bold tracking-tight text-ink tabular sm:text-[22px]">{formatNumber(s.customers)}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-neutral-bg" aria-hidden>
                <div className={cn("h-full rounded-full", BAR[TONES[s.key]])} style={{ width: `${Math.max(2, share)}%` }} />
              </div>
              <p className="mt-1.5 truncate text-xs text-ink-muted">
                {formatINR(s.revenue, { compact: true })} · Avg score {s.avgScore ?? "—"}
              </p>
              {s.rtoRisk > 0 && <p className="text-[11px] text-danger-ink">{formatNumber(s.rtoRisk)} RTO risk</p>}
            </Link>
          );
        })}
      </div>

      {activeSeg && (
        <div className="mt-3">
          <Insight icon={Lightbulb} tone="info" title={`What to do with ${activeSeg.label} customers`}>
            {SEGMENT_ACTIONS[active]} <span className="text-ink-muted">({activeSeg.rule})</span>
          </Insight>
        </div>
      )}

      <SectionTabs
        tabs={[
          {
            key: "list",
            label: active ? `${labelOf[active]} Customers` : "Top Customers",
            count: customers.length,
            content: (
              <Card>
                <CardHeader
                  title={active ? `${labelOf[active]} Customers` : "Top Customers"}
                  description="Top 500. Click a name to open their AI profile."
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
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
                  columns={[
                    {
                      key: "name",
                      label: "Customer Name",
                      render: (r) => (
                        <Link href={`/admin/analytics/predictions/customer/${encodeURIComponent(r.customerId)}`} className="font-medium text-brand-700 hover:underline" title="Open this customer's AI profile">
                          {r.name || r.customerId}
                        </Link>
                      ),
                      exportValue: (r) => r.name || "",
                    },
                    { key: "segment", label: "Segment", render: (r) => <Badge tone={TONES[r.segment]}>{labelOf[r.segment] ?? r.segment}</Badge>, exportValue: (r) => labelOf[r.segment] ?? r.segment },
                    {
                      key: "score",
                      label: "Engagement Score",
                      render: (r) => (
                        <span className="flex items-center gap-2">
                          <span className="w-7 text-right tabular">{formatNumber(r.score)}</span>
                          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-neutral-bg" aria-hidden>
                            <span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.max(2, Math.min(100, r.score ?? 0))}%` }} />
                          </span>
                        </span>
                      ),
                      exportValue: (r) => r.score,
                    },
                    { key: "rfm", label: "RFM (Recency · Frequency · Spend)", render: (r) => r.rfm ?? "—" },
                    { key: "orders", label: "Orders", render: (r) => formatNumber(r.orders) },
                    { key: "revenue", label: "Total Spend", render: (r) => formatINR(r.revenue) },
                    { key: "lastOrderAt", label: "Last Order", render: (r) => (r.lastOrderAt ? `${formatDate(r.lastOrderAt)} (${formatNumber(r.recencyDays)} d ago)` : "—"), exportValue: (r) => r.lastOrderAt ?? "" },
                    { key: "rtoOrders", label: "RTO Orders", render: (r) => (r.rtoRisk ? <Badge tone="danger">{formatNumber(r.rtoOrders)} · High risk</Badge> : formatNumber(r.rtoOrders)), exportValue: (r) => r.rtoOrders },
                    { key: "customerId", label: "Customer ID", render: (r) => <span className="font-mono text-xs">{r.customerId}</span>, exportValue: (r) => r.customerId },
                    {
                      key: "view",
                      label: "Actions",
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
                              Details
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
              </Card>
            ),
          },
          {
            key: "scores",
            label: "Score Distribution",
            content: (
              <Card>
                <CardHeader title="Engagement Score Distribution" description="How many customers fall in each score band. Score 0–100 = purchase behaviour (RFM, up to 70) + website activity in the last 30 days (up to 30)." />
                <CardBody>
                  <AxisFrame y="Number of Customers" x="Engagement Score Band (0 = least engaged, 100 = most engaged)">
                    <BarChart data={scoreDistribution.map((d) => ({ label: d.range, customers: d.customers }))} series={[{ key: "customers", label: "Customers", color: "#3b82f6" }]} label="Customers by engagement score" empty="No customers scored yet." />
                  </AxisFrame>
                </CardBody>
              </Card>
            ),
          },
          {
            key: "rules",
            label: "Segment Rules",
            count: segments.length,
            content: (
              <Card>
                <CardHeader title="How customers are grouped" description="The first rule that matches decides the segment. Refreshed every 15 minutes." />
                <CardBody>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {segments.map((s) => (
                      <li key={s.key} className="rounded-lg border border-line p-3">
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone={TONES[s.key]}>{s.label}</Badge>
                          <Link href={href(s.key, filter.sort)} scroll={false} className="text-xs font-medium text-brand-700 hover:underline">
                            {formatNumber(s.customers)} customers →
                          </Link>
                        </div>
                        <p className="mt-1.5 text-sm text-ink">{s.rule}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{SEGMENT_ACTIONS[s.key]}</p>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            ),
          },
        ]}
      />
    </>
  );
}
