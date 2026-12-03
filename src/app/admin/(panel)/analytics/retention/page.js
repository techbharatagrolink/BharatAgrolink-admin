import { CalendarClock, IndianRupee, Repeat, TrendingUp, Users } from "lucide-react";
import { loadAnalytics } from "@/lib/services/admin/analytics";
import { formatINR, formatNumber, formatPercent } from "@/lib/format";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LineChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { AnalyticsLoadState, AxisFrame, ComputedNote, Tip, analyticsPage } from "@/components/admin/analytics/analytics-parts";
import { Insight, KpiTiles } from "@/components/admin/analytics/kpi-tiles";
import { SectionTabs } from "@/components/admin/analytics/section-tabs";

export const metadata = { title: "Customer Retention" };

const MONTHS = Array.from({ length: 13 }, (_, i) => i);
const monthName = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
const shade = (pct) => Math.min(0.85, 0.08 + (pct / 100) * 0.9);

/** Shaded by the share of the cohort that ordered in that month. */
function Cell({ cell }) {
  if (!cell) return <span className="text-ink-muted/50">–</span>;
  return (
    <span
      className="inline-block min-w-12 rounded px-1.5 py-0.5 text-center tabular"
      style={{ backgroundColor: `rgba(16, 185, 129, ${shade(cell.pct).toFixed(2)})`, color: cell.pct >= 55 ? "#fff" : undefined }}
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

  // Retention curve: of all customers whose cohort has reached month m, the share who ordered in month m. A cohort
  // has reached month m once m whole months have started since its first month (India time).
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const monthsSince = (ym) => {
    const [y, mo] = String(ym).split("-").map(Number);
    return (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - mo);
  };
  const curve = MONTHS.slice(1).map((m) => {
    let base = 0;
    let back = 0;
    for (const c of cohorts) {
      if (monthsSince(c.cohort) < m) continue;
      base += c.size;
      back += c.months[m]?.customers ?? 0;
    }
    return { label: `M${m}`, month: m, pct: base ? Math.round((back / base) * 1000) / 10 : null, base };
  });
  const curveData = curve.filter((p) => p.pct != null);
  // Best cohort: highest share ordering again in month 1 (cohorts of at least 10 customers).
  const best = cohorts
    .filter((c) => c.size >= 10 && c.months[1])
    .sort((a, b) => (b.months[1]?.pct ?? 0) - (a.months[1]?.pct ?? 0))[0];

  return (
    <>
      {page.header(null)}
      <KpiTiles
        items={[
          { label: "Repeat Purchase Rate", value: formatPercent(repeatRatePct), icon: Repeat, tone: "brand", hint: `${formatNumber(repeatBuyers)} of ${formatNumber(buyers)} buyers`, href: "/admin/analytics/customers?segment=repeat" },
          { label: "Buyers", value: formatNumber(buyers), icon: Users, tone: "info", hint: "Customers with an order", href: "/admin/analytics/customers" },
          { label: "Avg. Revenue per Buyer", value: formatINR(avgRevenuePerBuyer), icon: IndianRupee, tone: "warning", hint: "Lifetime", href: "/admin/analytics/customers?sort=revenue" },
          { label: "Avg. Days Between Orders", value: avgDaysBetweenOrders == null ? "—" : `${formatNumber(avgDaysBetweenOrders)} days`, icon: CalendarClock, tone: "neutral", hint: "Repeat buyers" },
        ]}
      />

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {avgDaysBetweenOrders != null && (
          <Insight icon={CalendarClock} tone="info" title={`Customers re-order every ${formatNumber(avgDaysBetweenOrders)} days on average`}>
            Time reminders and offers around this interval, before the next crop season.
          </Insight>
        )}
        {best && (
          <Insight icon={TrendingUp} tone="success" title={`Best cohort: ${monthName(best.cohort)}`}>
            {formatPercent(best.months[1].pct)} of its {formatNumber(best.size)} new customers ordered again the next month. See what was different that month (offers, products, season).
          </Insight>
        )}
      </div>

      <SectionTabs
        tabs={[
          {
            key: "cohorts",
            label: "Cohort Table",
            count: cohorts.length,
            content: (
              <Card>
                <CardHeader
                  title="Monthly Cohort Retention"
                  description="Rows: customers by first order month. Columns: % of the cohort that ordered in month 0 (first month) to month 12. Hover a cell for customers and revenue."
                  actions={
                    <span className="flex items-center gap-1.5 text-[11px] text-ink-muted" aria-hidden>
                      Low
                      {[5, 25, 50, 75].map((p) => (
                        <span key={p} className="inline-block h-3 w-5 rounded-sm" style={{ backgroundColor: `rgba(16, 185, 129, ${shade(p).toFixed(2)})` }} />
                      ))}
                      High
                    </span>
                  }
                />
                <MiniTable
                  selectable
                  remember={false}
                  columnsButton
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
              </Card>
            ),
          },
          {
            key: "curve",
            label: "Retention Curve",
            content: (
              <Card>
                <CardHeader title="Retention Curve" description="Of all customers, the share who ordered again 1, 2, 3 … 12 months after their first order (every cohort that has reached that month). Hover a point." />
                <CardBody>
                  <AxisFrame y="% of customers ordering" x="Months after the first order">
                    <LineChart data={curveData} series={[{ key: "pct", label: "% ordering again", color: "#10b981" }]} label="Share of customers ordering again by month after their first order" empty="Not enough cohort history yet." dots />
                  </AxisFrame>
                </CardBody>
                <Tip>A curve that flattens instead of falling to zero means a loyal core keeps buying. Lift the early months with a second-order offer.</Tip>
              </Card>
            ),
          },
        ]}
      />
      <ComputedNote computed={computed} jobs={[{ key: "customer_insights", label: "customer insights" }]} />
    </>
  );
}
