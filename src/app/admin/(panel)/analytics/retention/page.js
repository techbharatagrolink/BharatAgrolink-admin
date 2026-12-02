import { CalendarClock, IndianRupee, Repeat, Users } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatINR, formatNumber, formatPercent } from "@/lib/format";
import { StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardHeader } from "@/components/ui/card";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, ComputedNote, Tip, analyticsPage } from "@/components/admin/analytics/analytics-parts";

export const metadata = { title: "Customer Retention" };

const MONTHS = Array.from({ length: 13 }, (_, i) => i);
const monthName = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

/** Shaded by the share of the cohort that ordered in that month. */
function Cell({ cell }) {
  if (!cell) return <span className="text-ink-muted/50">–</span>;
  const alpha = Math.min(0.85, 0.08 + (cell.pct / 100) * 0.9);
  return (
    <span
      className="inline-block min-w-12 rounded px-1.5 py-0.5 text-center tabular"
      style={{ backgroundColor: `rgba(16, 185, 129, ${alpha.toFixed(2)})`, color: cell.pct >= 55 ? "#fff" : undefined }}
      title={`${formatNumber(cell.customers)} customers · ${formatINR(cell.revenue)}`}
    >
      {formatPercent(cell.pct, cell.pct < 10 ? 1 : 0)}
    </span>
  );
}

/** Customer Retention: monthly cohorts by first order month, repeat rate and time between orders. */
export default async function AnalyticsRetentionPage({ searchParams }) {
  const sp = (await searchParams) ?? {};
  const page = await analyticsPage({ screen: "retention", title: "Customer Retention", description: "Monthly cohorts by first order month: the share of customers who ordered again in later months.", searchParams: sp, range: false });
  if (page.denied) return page.denied;

  const result = await loadAnalytics(page.user, "retention");
  const blocked = AnalyticsLoadState({ result, what: "customer retention" });
  if (blocked)
    return (
      <>
        {page.header(null)}
        {blocked}
      </>
    );

  const { cohorts, repeatRatePct, buyers, repeatBuyers, avgRevenuePerBuyer, avgDaysBetweenOrders, computed } = result.data;
  return (
    <>
      {page.header(null)}
      <StatGrid>
        <StatCard label="Repeat Purchase Rate" value={formatPercent(repeatRatePct)} icon={Repeat} hint={`${formatNumber(repeatBuyers)} of ${formatNumber(buyers)} buyers`} href="/admin/analytics/customers?segment=repeat" />
        <StatCard label="Buyers" value={formatNumber(buyers)} icon={Users} tone="info" href="/admin/analytics/customers" />
        <StatCard label="Avg. Revenue per Buyer" value={formatINR(avgRevenuePerBuyer)} icon={IndianRupee} tone="warning" hint="Lifetime" href="/admin/analytics/customers?sort=revenue" />
        <StatCard label="Avg. Days Between Orders" value={avgDaysBetweenOrders == null ? "—" : `${formatNumber(avgDaysBetweenOrders)} days`} icon={CalendarClock} tone="neutral" hint="Repeat buyers" />
      </StatGrid>

      <Card className="mt-4">
        <CardHeader title="Monthly Cohort Retention" description="Rows: customers by first order month. Columns: % of the cohort that ordered in month 0 (first month) to month 12. Hover a cell for customers and revenue." />
        <MiniTable selectable remember={false} columnsButton
          columns={[
            { key: "cohort", label: "First Order Month", render: (r) => <span className="font-medium">{monthName(r.cohort)}</span>, exportValue: (r) => monthName(r.cohort) },
            { key: "size", label: "New Customers", render: (r) => formatNumber(r.size) },
            ...MONTHS.map((m) => ({ key: `m${m}`, label: m === 0 ? "Month 0 (First)" : `Month ${m}`, render: (r) => <Cell cell={r.months[m]} />, exportValue: (r) => r.months[m]?.pct ?? "" })),
            { key: "revenue", label: "Total Revenue (₹)", render: (r) => formatINR(r.revenue) },
          ]}
          rows={cohorts.map((c) => ({ id: c.cohort, ...c }))}
          empty="No cohorts yet. They appear after the customer insights job has run."
          exportName={page.exportable ? "cohort-retention" : undefined}
        />
        <Tip>Customers re-order every {avgDaysBetweenOrders ?? "—"} days on average; time reminders and offers around this interval.</Tip>
      </Card>
      <ComputedNote computed={computed} jobs={[{ key: "customer_insights", label: "customer insights" }]} />
    </>
  );
}
