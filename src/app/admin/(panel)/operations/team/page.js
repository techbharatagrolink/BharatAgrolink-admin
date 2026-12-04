import Link from "next/link";
import { kpiHref } from "@/lib/content/admin/kpi-links";
import { checkPermission } from "@/lib/auth/session";
import { getOperationsTeam } from "@/lib/services/admin/insights";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { PermissionDenied } from "@/components/ui/states";
import { BarChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { KpiTargets } from "@/components/admin/dashboard/kpi-targets";
import { cn } from "@/lib/utils";
import { DateRangePicker } from "@/components/ui/date-range-picker";

export const metadata = { title: "Team Dashboard" };

const pctCell = (v, good = 90) => <span className={cn("tabular", v < good - 15 ? "text-danger-ink" : v < good ? "text-warning-ink" : "text-success-ink")}>{v}%</span>;

const YMD = /^\d{4}-\d{2}-\d{2}$/;
/** The "Show" choices of the daily trend on operations_team/dashboard.php (default 90 days). */
const TREND_PERIODS = [
  { value: "30", label: "Last 30 Days" },
  { value: "60", label: "Last 60 Days" },
  { value: "90", label: "Last 90 Days" },
  { value: "180", label: "Last 6 Months" },
  { value: "365", label: "Last 1 Year" },
];
const STATUS_TONE = { Critical: "danger", Warning: "warning", Good: "success", "No data": "neutral" };

const SHORT_DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDate = (ymd) => SHORT_DATE.format(new Date(`${ymd}T00:00:00Z`));
const shortDateYear = (ymd) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

/**
 * Daily trend rows -> chart points: one bar group per day for a month or less, otherwise one per week
 * (Mon-Sun, labelled by its Monday) so 90 / 180 / 365 days stay readable.
 */
function trendPoints(rows = []) {
  const keys = ["placed", "booked", "delivered", "rto"];
  if (rows.length <= 31) return rows.map((r) => ({ ...r, label: shortDate(r.date) }));
  const weeks = new Map();
  for (const r of rows) {
    const day = new Date(`${r.date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
    const monday = day.toISOString().slice(0, 10);
    const w = weeks.get(monday) ?? { date: monday, label: `Wk ${shortDate(monday)}`, placed: 0, booked: 0, delivered: 0, rto: 0 };
    for (const k of keys) w[k] += Number(r[k]) || 0;
    weeks.set(monday, w);
  }
  return [...weeks.values()];
}

const istDate = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
const pct = (v) => `${(Number(v) || 0).toFixed(1)}%`;

/** dashboard.php defaults: last 7 days, trend over the last 90 days. */
function filtersFrom(params) {
  const one = (key) => (Array.isArray(params?.[key]) ? params[key][0] : params?.[key]);
  const from = YMD.test(one("from") ?? "") ? one("from") : istDate(new Date(Date.now() - 7 * 86400000));
  const to = YMD.test(one("to") ?? "") ? one("to") : istDate(new Date());
  const days = TREND_PERIODS.some((p) => p.value === one("days")) ? one("days") : "90";
  return { from, to, days };
}

export default async function OperationsTeamPage({ searchParams }) {
  const { user, allowed } = await checkPermission("operations.team");
  if (!allowed) return (<><PageHeader title="Team Dashboard" /><PermissionDenied module="the operations team" /></>);
  const filters = filtersFrom(await searchParams);
  const header = <PageHeader title="Team Dashboard" description="Live operations work queue, KPIs and courier performance. Every card and KPI opens its records." />;
  const filterForm = (
    <form method="get" className="mb-4 grid grid-cols-2 items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:flex sm:flex-wrap">
      <div className="col-span-2 min-w-0 space-y-1.5 sm:w-64">
        <span className="block text-small font-medium text-ink-soft">Date range</span>
        {/* Both dates are required here, so the box has no Clear. */}
        <DateRangePicker fromName="from" toName="to" defaultFrom={filters.from ?? ""} defaultTo={filters.to ?? ""} clearable={false} applyLabel="Done" />
      </div>
      <div className="col-span-2 min-w-0 space-y-1.5 sm:w-44">
        <label htmlFor="team-days" className="block text-small font-medium text-ink-soft">
          Daily Trend
        </label>
        <Select id="team-days" name="days" defaultValue={filters.days} options={TREND_PERIODS} />
      </div>
      <Button type="submit" variant="primary" className="col-span-2 sm:col-span-1">
        Load Dashboard
      </Button>
    </form>
  );
  if (filters.from > filters.to) {
    return (<>{header}{filterForm}<Notice tone="warning">From date cannot be greater than To date.</Notice></>);
  }
  const d = await getOperationsTeam(user, filters);
  const s = d.stats;
  const summary = d.summary;
  const trendLabel = TREND_PERIODS.find((p) => p.value === filters.days).label;

  const live = d.live ?? null;
  const q = live?.queue ?? {};
  const per = live?.period ?? {};
  const work = d.work ?? {};
  const ih = work.inhouse ?? null;
  const periodLabel = filters.from === filters.to ? shortDateYear(filters.from) : `${shortDateYear(filters.from)} – ${shortDateYear(filters.to)}`;
  const agr = work.agreements ?? null;
  const hours = (h) => (h == null ? "—" : h >= 48 ? `${Math.floor(h / 24)} d` : `${h} h`);

  return (
    <>
      {header}
      {filterForm}

      {/* Live work queue: right now, independent of the date range. Every card opens its list. */}
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Work queue · right now</h2>
      <StatGrid>
        <StatCard label="To process" value={formatNumber(q.toProcess ?? 0)} hint={q.toProcessOver24h ? `${q.toProcessOver24h} waiting over 24 h` : "No shipment booked yet"} tone={q.toProcessOver24h ? "danger" : "brand"} href="/admin/orders?status=Pending" />
        <StatCard label="Awaiting pickup" value={formatNumber(q.awaitingPickup ?? 0)} hint={q.awaitingPickupOver24h ? `${q.awaitingPickupOver24h} booked over 24 h ago` : "Booked, courier not collected"} tone={q.awaitingPickupOver24h ? "danger" : "brand"} href="/admin/orders?status=Pickup" />
        <StatCard label="In transit" value={formatNumber(q.inTransit ?? 0)} tone="info" href="/admin/orders?status=In%20Transit" />
        <StatCard label="Out for delivery" value={formatNumber(q.outForDelivery ?? 0)} tone="info" href="/admin/orders?status=Out%20for%20Delivery" />
        <StatCard label="RTO in progress" value={formatNumber(q.rtoActive ?? 0)} tone={q.rtoActive ? "warning" : "brand"} href="/admin/orders?status=RTO" />
        <StatCard label="Open tickets" value={formatNumber(q.openTickets ?? 0)} hint={q.urgentTickets ? `${q.urgentTickets} urgent` : "Support"} tone={q.urgentTickets ? "danger" : "brand"} href="/admin/support" />
        <StatCard label="KYC waiting > 48 h" value={q.kycOverdue == null ? "—" : formatNumber(q.kycOverdue)} hint="Filed, not approved" tone={q.kycOverdue ? "danger" : "brand"} href="/admin/vendors?kyc=Pending" />
        <StatCard label="Out of stock" value={formatNumber(q.outOfStock ?? 0)} hint={q.lowStock ? `${q.lowStock} low / critical` : "Live stock items"} tone={q.outOfStock ? "warning" : "brand"} href="/admin/inventory/stock?status=OUT_OF_STOCK" />
        {agr ? <StatCard label="Seller agreement signed" value={`${formatNumber(agr.signed)} / ${formatNumber(agr.sellers)}`} hint={`${formatNumber(agr.pending)} not signed · ${agr.signedInPeriod} signed in period`} tone={agr.pending ? "warning" : "success"} href="/admin/vendors/agreements?status=pending" /> : null}
      </StatGrid>

      {/* Selected period. */}
      <h2 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-ink-muted">Selected period</h2>
      <StatGrid>
        <StatCard label="Orders placed" value={formatNumber(per.placed ?? 0)} href={`/admin/orders?from=${filters.from}&to=${filters.to}`} />
        <StatCard label="Delivered" value={formatNumber(per.delivered ?? 0)} hint={per.deliveryRate == null ? "No closed orders" : `${pct(per.deliveryRate)} of closed orders`} tone="success" href={`/admin/orders?status=Delivered&dateOn=delivered&from=${filters.from}&to=${filters.to}`} />
        <StatCard label="RTO" value={formatNumber(per.rto ?? 0)} hint={per.rtoRate == null ? "No closed orders" : `${pct(per.rtoRate)} RTO rate`} tone={per.rtoRate > 18 ? "danger" : "warning"} href={`/admin/orders?status=RTO&dateOn=rto&from=${filters.from}&to=${filters.to}`} />
        <StatCard label="Revenue delivered" value={formatINR(per.revenue ?? 0)} hint="Delivered in the period" href={`/admin/orders?status=Delivered&dateOn=delivered&from=${filters.from}&to=${filters.to}`} />
        <StatCard label="KPI achievement" value={pct(summary.kpiAchievement.pct)} hint={summary.kpiAchievement.label} tone="info" href="/admin/operations/team/setup" />
        <StatCard label="Weight disputes" value={formatNumber(per.weightDisputes ?? 0)} hint={per.weightDisputeExtra ? `${formatINR(per.weightDisputeExtra)} extra charged` : "Raised in the period"} tone={per.weightDisputes ? "warning" : "brand"} href="/admin/shipping/weight-discrepancy" />
      </StatGrid>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Needs attention now" description={`Oldest orders waiting on the team (orders from the last ${live?.windowDays ?? 60} days)`} />
          <MiniTable
            empty="Nothing waiting: every order is booked and picked up."
            columns={[
              { key: "orderId", label: "Order", render: (r) => <Link href={`/admin/orders/${encodeURIComponent(r.orderId)}`} className="font-mono text-xs text-brand-700 hover:underline">{r.orderId}</Link> },
              { key: "stage", label: "Stage", render: (r) => <Badge tone={r.stage === "To process" ? "warning" : "info"}>{r.stage}</Badge> },
              { key: "action", label: "Next step" },
              { key: "hours", label: "Waiting", align: "right", render: (r) => <span className={cn("tabular", r.hours >= 24 ? "font-medium text-danger-ink" : "text-ink")}>{hours(r.hours)}</span> },
              { key: "seller", label: "Seller", render: (r) => <span className="text-ink-soft">{r.seller || "—"}</span> },
              { key: "courier", label: "Courier", render: (r) => <span className="text-ink-soft">{r.courier || "—"}</span> },
            ]}
            rows={(live?.worklist ?? []).map((r) => ({ ...r, id: `${r.stage}-${r.orderId}` }))}
          />
        </Card>
        <Card>
          <CardHeader title="Team KPI targets" actions={<Link href="/admin/operations/team/setup" className="text-small font-medium text-brand-700 hover:underline">Setup</Link>} />
          <CardBody><KpiTargets rows={d.kpiTargets} /></CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="KPI health" description="Selected period · red below the red line" />
          <MiniTable
            empty="No KPI targets are configured."
            columns={[
              {
                key: "name",
                label: "Metric",
                render: (r) => (
                  <span>
                    {kpiHref(r) ? (
                      <Link href={kpiHref(r)} className="font-medium text-brand-700 hover:underline">
                        {r.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">{r.name}</span>
                    )}
                    {r.note && <span className="block text-xs text-ink-muted">{r.note}</span>}
                  </span>
                ),
              },
              { key: "actual", label: "Actual", align: "right", render: (r) => (r.actual == null ? "—" : pct(r.actual)) },
              { key: "target", label: "Target", align: "right", render: (r) => pct(r.target) },
              { key: "kri", label: "Red line", align: "right", render: (r) => pct(r.kri) },
              { key: "status", label: "Status", render: (r) => <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge> },
            ]}
            rows={d.kpiHealth}
          />
        </Card>
        <Card>
          <CardHeader title="Courier performance" description="Orders created in the selected period" actions={<Link href="/admin/shipping/delhivery" className="text-small font-medium text-brand-700 hover:underline">Courier orders</Link>} />
          <MiniTable
            empty={`No orders were created between ${filters.from} and ${filters.to}. Pick a wider date range.`}
            columns={[
              { key: "courier", label: "Courier", render: (r) => <span className="font-medium text-ink">{r.courier}</span> },
              { key: "orders", label: "Orders", align: "right" },
              { key: "delivered", label: "Delivered", align: "right" },
              { key: "rto", label: "RTO", align: "right", render: (r) => <span className={r.rto ? "text-danger-ink" : ""}>{r.rto}</span> },
              { key: "rtoRate", label: "RTO %", align: "right", render: (r) => (r.rtoRate == null ? "—" : <span className={cn("tabular", r.rtoRate > 18 ? "font-medium text-danger-ink" : "text-ink")}>{pct(r.rtoRate)}</span>) },
              { key: "avgDays", label: "Avg days to deliver", align: "right", render: (r) => (r.avgDays == null ? "—" : `${r.avgDays} d`) },
            ]}
            rows={(live?.couriers ?? []).map((r) => ({ ...r, id: r.courier }))}
          />
        </Card>
      </div>

      {/* Team work: who did what in the admin panel, and the Operation department's Inhouse Management tasks. */}
      <h2 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-ink-muted">Team work · {periodLabel}</h2>
      <p className="-mt-1 mb-2 text-xs text-ink-muted">Open, overdue and today&apos;s KRAs are live right now; completed tasks and admin actions are counted for {periodLabel}.</p>
      {ih?.available ? (
        <StatGrid>
          <StatCard label="Inhouse tasks open" value={formatNumber(ih.totals.open)} hint={ih.totals.submitted ? `${ih.totals.submitted} submitted for approval` : "Operation department"} tone="info" href={ih.tasksUrl} />
          <StatCard label="Tasks overdue" value={formatNumber(ih.totals.overdue)} hint="Open past their deadline" tone={ih.totals.overdue ? "danger" : "success"} href={ih.tasksUrl} />
          <StatCard label="Tasks completed" value={formatNumber(ih.totals.completedInPeriod)} hint={ih.totals.completedInPeriod ? `${ih.totals.onTimeInPeriod} by the deadline` : "In the selected period"} tone="success" href={ih.tasksUrl} />
          <StatCard label="Daily KRAs today" value={ih.totals.kraScheduledToday ? `${ih.totals.kraDoneToday} / ${ih.totals.kraScheduledToday}` : "None set"} hint={ih.totals.kraScheduledToday ? "Submitted / scheduled" : "No KRA schedule today"} tone={ih.totals.kraScheduledToday && ih.totals.kraDoneToday < ih.totals.kraScheduledToday ? "warning" : "brand"} href={ih.kraUrl} />
          <StatCard label="Admin actions" value={formatNumber(work.activity?.reduce((s, r) => s + r.total, 0) ?? 0)} hint={`${formatNumber(work.activity?.reduce((s, r) => s + r.shipments, 0) ?? 0)} shipments booked`} tone="brand" href={`/admin/audit?from=${filters.from}&to=${filters.to}`} />
        </StatGrid>
      ) : (
        <Notice tone="warning" className="mb-4">
          Inhouse Management tasks are not shown: {ih?.reason ?? "not connected"}
        </Notice>
      )}

      <div className="mt-4 grid gap-4">
        <Card>
          <CardHeader title="Team activity" description={`Admin panel actions from ${periodLabel} (audit log). Logins of the same person are combined; "last" is their latest action on any date.`} actions={<Link href="/admin/audit" className="text-small font-medium text-brand-700 hover:underline">Audit log</Link>} />
          <MiniTable
            empty="No ops activity recorded in this period."
            columns={[
              {
                key: "name",
                label: "Person",
                render: (r) => (
                  <span>
                    <Link href={`/admin/audit?q=${encodeURIComponent(r.name)}&from=${filters.from}&to=${filters.to}`} className="font-medium text-brand-700 hover:underline">{r.name}</Link>
                    <span className="block text-xs text-ink-muted">{r.role}{r.lastActive ? ` · last ${formatDateTime(r.lastActive)}` : ""}</span>
                  </span>
                ),
              },
              { key: "shipments", label: "Shipments", align: "right", render: (r) => <span title={`${r.shipmentFailures} failed attempts`}>{r.shipments}{r.shipmentFailures ? <span className="text-xs text-danger-ink"> +{r.shipmentFailures} failed</span> : null}</span> },
              { key: "orders", label: "Orders", align: "right" },
              { key: "products", label: "Products", align: "right" },
              { key: "sellers", label: "Sellers / KYC", align: "right" },
              { key: "support", label: "Support", align: "right" },
              { key: "payouts", label: "Payouts", align: "right" },
              { key: "total", label: "Total", align: "right", render: (r) => <span className="font-medium tabular">{r.total}</span> },
            ]}
            rows={work.activity ?? []}
          />
          {work.idleStaff?.length ? <p className="px-4 pb-3 text-xs text-ink-muted">No admin actions from {periodLabel}: {work.idleStaff.join(", ")}</p> : null}
        </Card>
        <Card>
          <CardHeader title="Inhouse tasks · Operation" description="Live: open tasks, oldest deadline first. Completed = in the selected dates." actions={ih?.available ? <a href={ih.tasksUrl} target="_blank" rel="noreferrer" className="text-small font-medium text-brand-700 hover:underline">Open Inhouse</a> : null} />
          {ih?.available ? (
            <>
              <MiniTable
                empty="No open tasks."
                columns={[
                  { key: "title", label: "Task", render: (r) => <a href={ih.tasksUrl} target="_blank" rel="noreferrer" className="block max-w-72 truncate font-medium text-brand-700 hover:underline" title={r.title}>{r.title}</a> },
                  { key: "people", label: "Owner", render: (r) => <span className="text-ink-soft">{r.people}</span> },
                  { key: "priority", label: "Priority", render: (r) => <Badge tone={r.priority === "critical" ? "danger" : r.priority === "high" ? "warning" : "neutral"}>{r.priority}</Badge> },
                  { key: "deadline", label: "Deadline", align: "right", render: (r) => (r.deadline ? <span className={r.overdue ? "font-medium text-danger-ink" : ""}>{formatDateTime(r.deadline)}</span> : "No deadline") },
                ]}
                rows={ih.openTasks}
              />
              <MiniTable
                empty="No one in the Operation department."
                columns={[
                  { key: "name", label: "Person", render: (r) => <span><span className="font-medium text-ink">{r.name}</span><span className="block text-xs text-ink-muted">{r.designation}</span></span> },
                  { key: "open", label: "Open", align: "right" },
                  { key: "overdue", label: "Overdue", align: "right", render: (r) => <span className={r.overdue ? "font-medium text-danger-ink" : ""}>{r.overdue}</span> },
                  { key: "completedInPeriod", label: "Completed", align: "right" },
                  { key: "assigned", label: "All time", align: "right" },
                ]}
                rows={ih.members}
              />
            </>
          ) : (
            <CardBody><p className="text-sm text-ink-muted">{ih?.reason ?? "Inhouse Management is not connected."}</p></CardBody>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title={(live?.trend?.length ?? 0) > 31 ? "Weekly trend" : "Daily trend"}
          description={`${trendLabel} · orders placed, shipments booked, delivered and RTO ${(live?.trend?.length ?? 0) > 31 ? "per week" : "per day"}. Click a legend item to hide it.`}
        />
        <CardBody>
          <BarChart
            data={trendPoints(live?.trend)}
            series={[
              { key: "placed", label: "Placed" },
              { key: "booked", label: "Booked" },
              { key: "delivered", label: "Delivered" },
              { key: "rto", label: "RTO" },
            ]}
            height={240}
            label="Orders placed, booked, delivered and RTO"
            empty="No orders in this period."
          />
        </CardBody>
      </Card>

      {/* Agent assignments stopped on 21 Oct 2026: show the agent table only when the period has assignments. */}
      {d.assignmentsInRange ? (
        <Card className="mt-4">
          <CardHeader title="Agent performance" actions={<Link href="/admin/operations/team/agents" className="text-small font-medium text-brand-700 hover:underline">Agent-wise report</Link>} />
          <MiniTable
            columns={[
              { key: "name", label: "Agent", render: (r) => <Link href={`/admin/operations/team/assignments?agent=${encodeURIComponent(r.name)}`} className="font-medium text-brand-700 hover:underline">{r.name}</Link> },
              { key: "assigned", label: "Assigned", align: "right" },
              { key: "open", label: "Open", align: "right" },
              { key: "breached", label: "Breached", align: "right", render: (r) => <span className={r.breached ? "font-medium text-danger-ink" : ""}>{r.breached}</span> },
              { key: "confirmedPct", label: "Confirmed", align: "right", render: (r) => pctCell(r.confirmedPct, 95) },
              { key: "dispatch24Pct", label: "Dispatch 24h", align: "right", render: (r) => pctCell(r.dispatch24Pct, 95) },
              { key: "ndrResolutionPct", label: "NDR resolved", align: "right", render: (r) => pctCell(r.ndrResolutionPct, 90) },
              { key: "escalations", label: "Escalations", align: "right" },
            ]}
            rows={d.agents}
          />
        </Card>
      ) : (
        <Notice tone="info" className="mt-4">
          No orders were assigned to agents in this period (assignments stopped on 21 Oct 2026), so the per-agent table is hidden.{" "}
          <Link href="/admin/operations/team/agents" className="font-medium underline">
            Agent-wise report
          </Link>
        </Notice>
      )}
    </>
  );
}
