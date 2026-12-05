import Form from "next/form";
import Link from "next/link";
import { CalendarRange, RefreshCw, SlidersHorizontal } from "lucide-react";
import { checkPermission } from "@/lib/auth/session";
import { getOperationsCenter, getOperationsTeam } from "@/lib/services/admin/insights";
import { getOpsDeliveries, getOpsSla } from "@/lib/services/admin/ops-sla";
import { DeliveriesDay } from "@/components/admin/ops-sla/deliveries-day";
import { OpsSlaBoard } from "@/components/admin/ops-sla/ops-sla-board";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { Notice, PageHeader, StatCard, StatGrid } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { PermissionDenied } from "@/components/ui/states";
import { BarChart } from "@/components/charts/charts";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { DateRangePicker } from "@/components/ui/date-range-picker";

export const metadata = { title: "Operations Dashboard" };

const YMD = /^\d{4}-\d{2}-\d{2}$/;
/** The "Show" choices of the daily trend on operations_team/dashboard.php (default 90 days). */
const TREND_PERIODS = [
  { value: "30", label: "Last 30 Days" },
  { value: "60", label: "Last 60 Days" },
  { value: "90", label: "Last 90 Days" },
  { value: "180", label: "Last 6 Months" },
  { value: "365", label: "Last 1 Year" },
];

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

/** Defaults: last 30 days (enough orders for fair percentages), trend over the last 90 days. */
function filtersFrom(params) {
  const one = (key) => (Array.isArray(params?.[key]) ? params[key][0] : params?.[key]);
  const from = YMD.test(one("from") ?? "") ? one("from") : istDate(new Date(Date.now() - 29 * 86400000));
  const to = YMD.test(one("to") ?? "") ? one("to") : istDate(new Date());
  const days = TREND_PERIODS.some((p) => p.value === one("days")) ? one("days") : "90";
  const person = /^[\w-]{1,40}$/.test(String(one("person") ?? "")) ? String(one("person")) : "";
  const day = YMD.test(one("day") ?? "") ? one("day") : "";
  return { from, to, days, person, day, alert: String(one("alert") ?? "") };
}

/** Quick date picks shown as chips above the dashboard (IST dates). */
function presets() {
  const today = istDate(new Date());
  const back = (n) => istDate(new Date(Date.now() - n * 86400000));
  const monthStart = `${today.slice(0, 8)}01`;
  const prevMonthEnd = istDate(new Date(Date.parse(`${monthStart}T00:00:00+05:30`) - 86400000));
  return [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: back(1), to: back(1) },
    { label: "Last 7 days", from: back(6), to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "Last 30 days", from: back(29), to: today },
    { label: "Last month", from: `${prevMonthEnd.slice(0, 8)}01`, to: prevMonthEnd },
    { label: "Last 90 days", from: back(89), to: today },
  ];
}

export default async function OperationsTeamPage({ searchParams }) {
  const { user, allowed } = await checkPermission("operations.team");
  if (!allowed) return (<><PageHeader title="Operations Dashboard" /><PermissionDenied module="the operations team" /></>);
  const filters = filtersFrom(await searchParams);
  const header = (
    <PageHeader
      title="Operations Dashboard"
      description="Orders from booking to delivery: what is late, how fast, and who needs help."
      actions={
        <>
          <Link href="/admin/operations/team/assignments" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink-soft transition hover:border-line-strong hover:text-ink">Order Assignment</Link>
          <Link href="/admin/operations/team/setup" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink-soft transition hover:border-line-strong hover:text-ink"><SlidersHorizontal className="size-4" aria-hidden />Targets</Link>
        </>
      }
    />
  );
  const filterForm = (people = [], generatedAt = null) => (
    <div className="mb-4 rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-card)] sm:p-4">
      <Form action="/admin/operations/team" className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
        <div className="min-w-0 space-y-1.5 sm:col-span-2 lg:w-64">
          <span className="flex items-center gap-1.5 text-small font-medium text-ink-soft"><CalendarRange className="size-3.5" aria-hidden />Date range</span>
          {/* Both dates are required here, so the box has no Clear. */}
          <DateRangePicker fromName="from" toName="to" defaultFrom={filters.from ?? ""} defaultTo={filters.to ?? ""} clearable={false} applyLabel="Done" />
        </div>
        <div className="min-w-0 space-y-1.5 lg:w-52">
          <label htmlFor="team-person" className="block text-small font-medium text-ink-soft">
            Ops person
          </label>
          <Select id="team-person" name="person" defaultValue={filters.person} options={[{ value: "", label: "Whole team" }, ...people.map((p) => ({ value: p.id, label: p.name }))]} />
        </div>
        <div className="min-w-0 space-y-1.5 lg:w-44">
          <label htmlFor="team-days" className="block text-small font-medium text-ink-soft">
            Trend chart
          </label>
          <Select id="team-days" name="days" defaultValue={filters.days} options={TREND_PERIODS} />
        </div>
        <Button type="submit" variant="primary" className="w-full justify-center sm:col-span-2 lg:w-auto">
          <RefreshCw className="size-4" aria-hidden />
          Load Dashboard
        </Button>
        {generatedAt ? <p className="text-center text-xs text-ink-muted sm:col-span-2 sm:text-left lg:ml-auto lg:self-center">Updated {formatDateTime(generatedAt)}</p> : null}
      </Form>
      <div className="-mx-3 mt-3 flex items-center gap-1.5 overflow-x-auto border-t border-line px-3 pt-3 scrollbar-thin sm:-mx-4 sm:px-4">
        <span className="mr-1 shrink-0 text-micro font-semibold uppercase tracking-wide text-ink-muted">Quick</span>
        {presets().map((p) => {
          const active = p.from === filters.from && p.to === filters.to;
          const qs = new URLSearchParams({ from: p.from, to: p.to, days: filters.days, ...(filters.person ? { person: filters.person } : {}) });
          return (
            <Link
              key={p.label}
              href={`/admin/operations/team?${qs}`}
              aria-current={active ? "true" : undefined}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition ${active ? "border-brand-600 bg-brand-600 text-white" : "border-line text-ink-soft hover:border-brand-600 hover:text-brand-700"}`}
            >
              {p.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
  if (filters.from > filters.to) {
    return (<>{header}{filterForm()}<Notice tone="warning">From date cannot be greater than To date.</Notice></>);
  }
  const range = { from: filters.from, to: filters.to, days: filters.days };
  const [d, sla, center, deliveries] = await Promise.all([
    getOperationsTeam(user, range),
    getOpsSla(user, { ...range, person: filters.person }),
    getOperationsCenter(user).catch(() => null),
    getOpsDeliveries(user, { day: filters.day, person: filters.person }),
  ]);
  const boardQuery = { from: filters.from, to: filters.to, days: filters.days, ...(filters.person ? { person: filters.person } : {}) };
  const deliveriesDay = <DeliveriesDay data={deliveries.data} error={deliveries.error} day={filters.day} basePath="/admin/operations/team" query={boardQuery} person={Boolean(filters.person)} />;
  const trendLabel = TREND_PERIODS.find((p) => p.value === filters.days).label;

  const live = d.live ?? null;
  const q = live?.queue ?? {};
  const per = live?.period ?? {};
  const work = d.work ?? {};
  const ih = work.inhouse ?? null;
  const periodLabel = filters.from === filters.to ? shortDateYear(filters.from) : `${shortDateYear(filters.from)} – ${shortDateYear(filters.to)}`;
  const agr = work.agreements ?? null;
  const hours = (h) => (h == null ? "—" : h >= 48 ? `${Math.floor(h / 24)} d` : `${h} h`);

  const periodSection = (
    <section className="space-y-4">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Selected period · {periodLabel}</h2>
      <StatGrid>
        <StatCard label="Orders placed" value={formatNumber(per.placed ?? 0)} href={`/admin/orders?from=${filters.from}&to=${filters.to}`} />
        <StatCard label="Delivered" value={formatNumber(per.delivered ?? 0)} hint={per.deliveryRate == null ? "No closed orders" : `${pct(per.deliveryRate)} of closed orders`} tone="success" href={`/admin/orders?status=Delivered&dateOn=delivered&from=${filters.from}&to=${filters.to}`} />
        <StatCard label="RTO" value={formatNumber(per.rto ?? 0)} hint={per.rtoRate == null ? "No closed orders" : `${pct(per.rtoRate)} RTO rate`} tone={per.rtoRate > 18 ? "danger" : "warning"} href={`/admin/orders?status=RTO&dateOn=rto&from=${filters.from}&to=${filters.to}`} />
        <StatCard label="Revenue delivered" value={formatINR(per.revenue ?? 0)} hint="Delivered in the period" href={`/admin/orders?status=Delivered&dateOn=delivered&from=${filters.from}&to=${filters.to}`} />
        <StatCard label="Weight disputes" value={formatNumber(per.weightDisputes ?? 0)} hint={per.weightDisputeExtra ? `${formatINR(per.weightDisputeExtra)} extra charged` : "Raised in the period"} tone={per.weightDisputes ? "warning" : "brand"} href="/admin/shipping/weight-discrepancy" />
      </StatGrid>

      {center?.escalations?.length ? (
        <Card>
          <CardHeader title="Open escalations" description="Raised on NDR & Escalations and still open" actions={<Link href="/admin/operations/ndr" className="text-small font-medium text-brand-700 hover:underline">NDR & escalations</Link>} />
          <MiniTable
            columns={[
              { key: "title", label: "Escalation", render: (r) => <span className="block max-w-56 truncate font-medium text-ink">{r.title}</span> },
              { key: "orderId", label: "Order", render: (r) => <Link href={`/admin/orders/${r.orderId}`} className="font-mono text-xs text-brand-700 hover:underline">{r.orderId}</Link> },
              { key: "severity", label: "Severity", render: (r) => <StatusBadge status={r.severity} /> },
              { key: "owner", label: "Owner" },
              { key: "firstSeenAt", label: "Since", render: (r) => formatDateTime(r.firstSeenAt) },
            ]}
            rows={center.escalations}
          />
        </Card>
      ) : null}
    </section>
  );

  const teamSection = (
    <section className="space-y-4">
      {/* Team work: who did what in the admin panel, and the Operation department's Inhouse Management tasks. */}
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Team work · {periodLabel}</h2>
      <p data-card-desc className="-mt-1 mb-2 text-xs text-ink-muted">Open, overdue and today&apos;s KRAs are live right now; completed tasks and admin actions are counted for {periodLabel}.</p>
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
        {work.activity?.length ? (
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
        ) : (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-soft">
            Team activity: no admin panel actions by the ops team in {periodLabel}
            {work.idleStaff?.length ? ` (${work.idleStaff.join(", ")})` : ""}.{" "}
            <Link href="/admin/audit" className="font-medium text-brand-700 hover:underline">Audit log</Link>
          </p>
        )}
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
    </section>
  );

  const trendSection = (
      <Card>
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
  );

  return (
    <>
      {header}
      {filterForm(sla.data?.people ?? [], sla.data?.period?.generatedAt)}

      {sla.data && filters.person ? (
        <Notice tone="info" className="mb-4">
          Showing only the orders assigned to {sla.data.people?.find((p) => p.id === filters.person)?.name ?? "this person"} (what they see on My Orders). Seller and support KPIs are team-wide and hidden here; the sections below the board stay team-wide.
        </Notice>
      ) : null}
      {sla.data ? (
        <OpsSlaBoard
          data={sla.data}
          basePath="/admin/operations/team"
          query={{ from: filters.from, to: filters.to, days: filters.days, ...(filters.person ? { person: filters.person } : {}) }}
          activeAlert={filters.alert}
          owner={filters.person ? sla.data.people?.find((p) => p.id === filters.person)?.name ?? "This person" : ""}
          afterHeadline={deliveriesDay}
          extra={{ overview: periodSection, team: teamSection, trend: trendSection }}
        />
      ) : (
        <div className="space-y-6">
          <Notice tone="warning">The SLA dashboard could not be loaded: {sla.error}</Notice>
          {deliveriesDay}
          {periodSection}
          {teamSection}
          {trendSection}
        </div>
      )}
    </>
  );
}
