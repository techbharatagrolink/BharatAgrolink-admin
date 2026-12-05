import Link from "next/link";
import { AlarmClock, ArrowDownRight, ArrowUpRight, ChevronRight, Info, PackageSearch, ShieldAlert, Truck } from "lucide-react";
import { DashboardTabs } from "./dashboard-tabs";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Bullet, Gauge, STATUS_COLOR, Sparkline } from "./gauge";
import { AlertsPanel } from "./alerts-panel";
import { GreenPlan, ProcessQueue, duration, recordsLink } from "./action-panels";

/*
 * Operations SLA board (API GET /admin/operations/sla, or /admin/lists/my-orders/summary for one person).
 * Layout: one hero gauge (SLA score) + action tiles, the order journey, a scorecard per KPI group
 * (bullet bars: zones from the safe limit and target, value bar, target tick), alerts, RTO risk, team.
 * KPIs with nothing to measure in the period are listed in one line, not drawn empty.
 */

const GROUPS = [
  { id: "ops", title: "Ops team's own work", description: "What the ops team controls: booking the courier, calling after delivery, fixing failed deliveries" },
  { id: "delivery", title: "Pickup & delivery", description: "After booking: the seller hands over, the courier delivers. Returns (RTO) land here" },
  { id: "seller", title: "Sellers & support", description: "Seller KYC, signed agreement, live stock, support tickets" },
];

/** KPI -> the alerts behind it (or its page). */
const KPI_ALERT = {
  booked_4h_pct: "booking",
  same_day_process_pct: "booking",
  dispatch_24h_pct: "pickup",
  dispatch_48h_pct: "pickup",
  edd_accuracy_pct: "transit",
  ofd_success_pct: "delivery",
  ndr_resolution_pct: "ndr",
  delivery_call_24h_pct: "call",
  kyc_approval_24h_pct: "kyc",
};
const KPI_PAGE = {
  rto_pct: "#rto",
  confirmation_pct: "/admin/orders?status=Cancelled",
  agreement_signed_pct: "/admin/vendors/agreements?status=pending",
  stock_in_stock_pct: "/admin/inventory/stock?status=OUT_OF_STOCK",
  ticket_resolution_pct: "/admin/support",
};

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(Number(v) % 1 ? 1 : 0)}%`);
const SHORT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDate = (ymd) => (ymd ? SHORT.format(new Date(`${ymd}T00:00:00Z`)) : "");
const minusDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);

/** This page with ?alert=<type> (keeping its other filters), scrolled to the alerts. */
const alertLink = (basePath, query, type) => `${basePath}?${new URLSearchParams({ ...query, ...(type ? { alert: type } : {}) })}${type ? "#alerts" : ""}`;
// Order KPIs open the orders behind the number; seller KPIs open their own pages (KYC: the KYC alerts).
const kpiHref = (k, basePath, query) =>
  k.group !== "seller" ? recordsLink(basePath, query, "kpi", k.code) : KPI_ALERT[k.code] ? alertLink(basePath, query, KPI_ALERT[k.code]) : KPI_PAGE[k.code] ?? null;

function Delta({ k }) {
  if (k.delta == null || k.delta === 0) return <span className="text-ink-muted">{k.delta === 0 ? "No change" : "—"}</span>;
  const better = k.lowerIsBetter ? k.delta < 0 : k.delta > 0;
  const Icon = k.delta > 0 ? ArrowUpRight : ArrowDownRight;
  const quiet = k.lowSample || Math.abs(k.delta) < 3;
  return (
    <span className={cn("inline-flex items-center font-medium", quiet ? "text-ink-muted" : better ? "text-success-ink" : "text-danger-ink")} title={`Previous period ${fmtPct(k.previous)}`}>
      <Icon className="size-3.5" aria-hidden />
      {Math.abs(k.delta).toFixed(1)} pts
    </span>
  );
}

/** Where the value sits: past the safe limit (KRI breached), between safe limit and target, or on target. */
function ZoneLabel({ k }) {
  if (k.actual == null) return null;
  const bad = k.lowerIsBetter ? k.actual > k.kri : k.actual < k.kri;
  const ok = k.lowerIsBetter ? k.actual <= k.target : k.actual >= k.target;
  if (k.lowSample) return <span className="font-medium text-ink-soft">{bad ? "Past safe limit (small sample)" : ok ? "On target (small sample)" : "Below target (small sample)"}</span>;
  return bad ? <span className="font-semibold text-danger-ink">KRI breached</span> : ok ? <span className="font-semibold text-success-ink">On target</span> : <span className="font-semibold text-warning-ink">Below target, within safe limit</span>;
}

/** One scorecard row: name + value, bullet bar, counts / change / trend. */
function KpiRow({ k, basePath, query }) {
  const href = kpiHref(k, basePath, query);
  const counts = `${formatNumber(k.hit)} of ${formatNumber(k.total)}${k.pending ? ` · ${k.pending} in progress` : ""}`;
  // Under 20 measurements a % swings a lot: show it in neutral ink, not as a red alarm.
  const status = k.lowSample ? "Small sample" : k.status;
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-small leading-snug" title={k.explain}>
          {href ? (
            <Link href={href} className="font-medium text-ink hover:text-brand-700 hover:underline">
              {k.name}
            </Link>
          ) : (
            <span className="font-medium text-ink">{k.name}</span>
          )}
        </p>
        <span className="flex shrink-0 items-baseline gap-1.5">
          <span className="text-lg font-bold tabular" style={{ color: STATUS_COLOR[status] }}>
            {fmtPct(k.actual)}
          </span>
          <span className="text-right text-[11px] leading-tight text-ink-muted">
            target {k.lowerIsBetter ? "≤ " : ""}
            {k.target}%
            {k.kri != null ? (
              <span className="block">
                safe limit {k.lowerIsBetter ? "≤ " : "≥ "}
                {k.kri}%
              </span>
            ) : null}
          </span>
        </span>
      </div>
      <Bullet value={k.actual} target={k.target} kri={k.kri} lowerIsBetter={k.lowerIsBetter} status={status} className="mt-1.5" />
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="min-w-0 truncate text-ink-muted">
          <ZoneLabel k={k} /> · {counts}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <Delta k={k} />
          {k.spark?.length ? <Sparkline points={k.spark} target={k.target} className="h-[18px] w-[72px]" /> : null}
        </span>
      </div>
      {k.note || (k.lowSample && k.interval) ? (
        <p className={cn("mt-1 text-[11px]", k.note ? "font-medium text-ink-soft" : "text-ink-muted")}>
          {k.note ?? `Only ${k.total} measured: the real rate is likely ${k.interval[0]}–${k.interval[1]}%`}
        </p>
      ) : null}
    </li>
  );
}

function Scorecard({ group, kpis, basePath, query }) {
  const measured = kpis.filter((k) => k.status !== "No data");
  const idle = kpis.filter((k) => k.status === "No data");
  const firm = measured.filter((k) => !k.lowSample);
  const critical = firm.filter((k) => k.status === "Critical").length;
  const warning = firm.filter((k) => k.status === "Warning").length;
  const small = measured.length - firm.length;
  return (
    <Card className="flex flex-col">
      <CardHeader
        title={group.title}
        description={group.description}
        actions={
          <span className="flex gap-1">
            {critical ? <Badge tone="danger">{critical} critical</Badge> : null}
            {warning ? <Badge tone="warning">{warning} warning</Badge> : null}
            {!critical && !warning && firm.length ? <Badge tone="success">On target</Badge> : null}
            {small ? <Badge tone="neutral" title="Fewer than 20 measurements: not rated yet">{small} small sample</Badge> : null}
          </span>
        }
      />
      {measured.length ? (
        <ul className="divide-y divide-line">
          {measured.map((k) => (
            <KpiRow key={k.code} k={k} basePath={basePath} query={query} />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-ink-muted">Nothing to measure in this period.</p>
      )}
      {idle.length && measured.length ? (
        <p className="mt-auto border-t border-line px-4 py-2 text-[11px] text-ink-muted">
          No data this period: {idle.map((k) => k.name.replace(/ %$/, "")).join(", ")}
        </p>
      ) : null}
    </Card>
  );
}

function Journey({ stages, basePath, query }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      {stages.map((s, i) => (
        <Link
          key={s.id}
          href={recordsLink(basePath, query, "stage", s.id)}
          className={cn(
            "group flex flex-col rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-card)] transition hover:border-line-strong",
            s.breached && "border-l-4 border-l-[var(--warning-ink)]",
          )}
        >
          <div className="flex items-center justify-between gap-2 text-micro font-semibold uppercase tracking-wide text-ink-muted">
            <span>
              {i + 1} · {s.owner}
            </span>
            <span className="font-normal normal-case" title="Time limit for this stage, set on Rules & SLA">limit {duration(s.slaHours)}</span>
          </div>
          <p className="mt-0.5 font-medium text-ink">{s.label}</p>
          {s.done ? (
            <div className="mt-2">
              <p className="flex items-baseline gap-1.5">
                <span
                  className={cn("text-xl font-bold tabular", s.done < 20 ? "text-ink" : s.onTimePct >= 90 ? "text-success-ink" : s.onTimePct >= 75 ? "text-warning-ink" : "text-danger-ink")}
                >
                  {Math.round((s.done * s.onTimePct) / 100)}
                  <span className="text-base font-semibold text-ink-muted"> / {s.done}</span>
                </span>
                <span className="text-xs text-ink-soft">on time ({fmtPct(s.onTimePct)})</span>
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted" title={`Median ${duration(s.medianHours)}; 1 in 10 took longer than ${duration(s.p90Hours)}`}>
                Usually takes {duration(s.medianHours)}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-ink-muted">Nothing finished this stage in these dates.</p>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 text-xs">
            <span className="text-ink-soft">
              <span className="font-semibold tabular text-ink">{s.waiting}</span> waiting
            </span>
            {s.breached ? <Badge tone="warning">{s.breached} late</Badge> : null}
            {s.atRisk ? <Badge tone="warning">{s.atRisk} near</Badge> : null}
            <ChevronRight className="ml-auto size-4 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
          </div>
        </Link>
      ))}
    </div>
  );
}

function RtoSection({ rto, person }) {
  const level = { High: "danger", Medium: "warning", Low: "neutral" };
  const sources = !person && (rto.products.length || rto.areas.length || rto.payment.length);
  if (!rto.risky.length) {
    return (
      <div id="rto" className="scroll-mt-32 space-y-3">
        <p className="flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-soft">
          <ShieldAlert className="size-4 shrink-0 text-success-ink" aria-hidden />
          RTO risk: no open order is above the usual return rate right now (shop-wide RTO {rto.baseRatePct}%, from {formatNumber(rto.closed)} closed sub-orders of the last 12 months).
        </p>
        {sources ? <RtoSources rto={rto} wide /> : null}
      </div>
    );
  }
  return (
    <div id="rto" className="grid scroll-mt-32 gap-4 xl:grid-cols-3">
      <Card className={person || !sources ? "xl:col-span-3" : "xl:col-span-2"}>
        <CardHeader
          title="RTO risk · open orders"
          description={`Chance each open order comes back, learned from ${formatNumber(rto.closed)} closed sub-orders of the last 12 months (shop-wide RTO ${rto.baseRatePct}%). Call high-risk customers before dispatch.`}
        />
        {(
          <MiniTable
            columns={[
              { key: "orderId", label: "Order", render: (r) => <Link href={r.href} className="font-mono text-xs text-brand-700 hover:underline">{r.orderId}</Link> },
              { key: "risk", label: "Risk", align: "right", render: (r) => <Badge tone={level[r.level]}>{r.risk}% {r.level}</Badge> },
              { key: "reasons", label: "Why", render: (r) => <span className="block max-w-80 text-xs text-ink-soft">{r.reasons.length ? r.reasons.join(" · ") : "Several small factors"}</span> },
              { key: "product", label: "Product", render: (r) => <span className="block max-w-48 truncate text-xs" title={r.product}>{r.product}</span> },
              { key: "stage", label: "Stage", render: (r) => <span className="text-xs">{r.stage}</span> },
              { key: "paymentMode", label: "Payment", render: (r) => <span className="text-xs uppercase">{r.paymentMode}</span> },
              ...(person ? [] : [{ key: "owner", label: "Owner", render: (r) => <span className="text-xs">{r.owner}</span> }]),
            ]}
            rows={rto.risky.map((r) => ({ ...r, id: `${r.orderId}-${r.invoice}` }))}
          />
        )}
      </Card>
      {sources ? <RtoSources rto={rto} /> : null}
    </div>
  );
}

/** RTO rate by product, state and payment mode (last 12 months). wide = three columns side by side. */
function RtoSources({ rto, wide = false }) {
  return (
        <Card>
          <CardHeader title="Where returns come from" description="Last 12 months · returned / closed sub-orders · ranked by smoothed rate, so tiny samples don't top the list" />
          <CardBody className={wide ? "grid gap-6 md:grid-cols-3" : "space-y-4"}>
            {[
              ["Products", rto.products],
              ["States", rto.areas],
              ["Payment", rto.payment],
            ].map(([title, rows]) => (
              <div key={title}>
                <p className="mb-1.5 text-micro font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
                <ul className="space-y-1.5">
                  {rows.slice(0, 5).map((r) => {
                    const color = r.ratePct >= 50 ? "var(--danger-ink)" : r.ratePct >= rto.baseRatePct ? "var(--warning-ink)" : "var(--success-ink)";
                    return (
                      <li key={r.key} className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate" title={r.label}>{r.label}</span>
                          <span className="tabular text-ink-muted">{r.rto}/{r.closed}</span>
                          <span className="w-11 text-right font-semibold tabular" style={{ color }}>{r.ratePct}%</span>
                        </div>
                        <div className="mt-0.5 h-1 rounded-full bg-neutral-bg">
                          <div className="h-1 rounded-full" style={{ width: `${Math.min(100, r.ratePct)}%`, background: color }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {rto.firstOrderPct != null ? <p className={cn("text-xs text-ink-muted", wide && "md:col-span-3")}>A new customer&apos;s first order returns {rto.firstOrderPct}% of the time: confirm first COD orders by phone before dispatch.</p> : null}
          </CardBody>
        </Card>
  );
}

function TeamTable({ rows }) {
  if (rows.every((r) => r.name === "Unassigned")) {
    const n = rows.reduce((s, r) => s + r.subOrders, 0);
    return (
      <Notice tone="warning">
        Team SLA by person: none of the {formatNumber(n)} sub-orders in this period is assigned to an ops person, so nobody can be scored yet. New orders are auto-assigned every 10 minutes once this release is live; older ones can be assigned on{" "}
        <Link href="/admin/operations/team/assignments" className="font-medium underline">
          Order Assignment
        </Link>
        .
      </Notice>
    );
  }
  return (
    <Card>
      <CardHeader title="Team SLA by person" description="Sub-orders placed in the period, by the ops person they are assigned to (what each sees on My Orders). Booking on time = within the booking limit in working hours." actions={<Link href="/admin/operations/team/assignments" className="text-small font-medium text-brand-700 hover:underline">Order Assignment</Link>} />
      <MiniTable
        empty="No sub-orders in this period."
        columns={[
          { key: "name", label: "Person", render: (r) => (r.name === "Unassigned" ? <span className="text-ink-muted">Unassigned</span> : <span className="font-medium text-ink">{r.name}</span>) },
          { key: "subOrders", label: "Sub-orders", align: "right" },
          { key: "bookedOnTimePct", label: "Booked on time", align: "right", render: (r) => (r.bookedOnTimePct == null ? "—" : <span className={cn("tabular", r.bookedOnTimePct >= 90 ? "text-success-ink" : r.bookedOnTimePct >= 80 ? "text-warning-ink" : "text-danger-ink")}>{r.bookedOnTimePct}%</span>) },
          { key: "medianBookHours", label: "Typical booking", align: "right", render: (r) => duration(r.medianBookHours) },
          { key: "delivered", label: "Delivered", align: "right" },
          { key: "rto", label: "RTO", align: "right", render: (r) => <span className={r.rto ? "text-danger-ink" : ""}>{r.rto}</span> },
          { key: "openAlerts", label: "Open alerts", align: "right" },
          { key: "breached", label: "Past limit", align: "right", render: (r) => <span className={r.breached ? "font-semibold text-danger-ink" : ""}>{r.breached}</span> },
        ]}
        rows={rows.map((r) => ({ ...r, id: r.name }))}
      />
    </Card>
  );
}


/** Headline score: average of the order KPIs, each as a share of its target (capped at 100). */
function ScoreCard({ score, person, owner }) {
  const enough = score.value != null && (score.sample ?? 0) >= 20;
  const status = !enough ? "No data" : score.value >= 90 ? "Good" : score.value >= 75 ? "Warning" : "Critical";
  const weakest = [...(score.parts ?? [])].sort((a, b) => a.pct - b.pct).slice(0, 3).filter((p) => p.pct < 100);
  return (
    <Card>
      <CardBody className="flex h-full flex-col items-center py-4">
        <p className="text-small font-medium text-ink-soft" title="Each order KPI scores its value as a share of its target (100 = on target, capped), then the scores are averaged. 90+ is good, below 75 is critical.">
          {person ? (owner ? `${owner}: on-time score` : "My on-time score") : "Team on-time score"} <Info className="inline size-3.5 align-[-2px] text-ink-muted" aria-hidden />
        </p>
        {enough ? (
          <>
            <Gauge value={score.value} target={90} kri={75} status={status} size="lg" label="On-time score" className="mt-1" />
            <p data-card-desc className="mt-1 text-center text-[11px] text-ink-muted">100 = every order KPI on target · from {formatNumber(score.sample)} measurements</p>
            {weakest.length ? (
              <ul className="mt-3 w-full space-y-1 border-t border-line pt-2 text-[11px]">
                <li className="font-semibold uppercase tracking-wide text-ink-muted">Pulling it down</li>
                {weakest.map((p) => (
                  <li key={p.name} className="flex justify-between gap-2">
                    <span className="truncate text-ink-soft" title={p.name}>{p.name.replace(/ %$/, "").replace(/ \(Max cap\)/, "")}</span>
                    <span className="shrink-0 font-semibold tabular text-danger-ink">{p.pct}% of target</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
            <p className="text-3xl font-bold text-ink-muted">—</p>
            <p className="mt-1 max-w-52 text-xs text-ink-muted">
              {score.sample ? `Only ${score.sample} measurements in this period: too few to score fairly. Pick a longer date range.` : "No orders measured in this period."}
            </p>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

const AGE_TONE = ["", "bg-warning-bg/60", "bg-warning-bg", "bg-danger-bg", "bg-danger-bg font-semibold text-danger-ink"];

/** Where orders get stuck (ageing per stage) and who slows them down (sellers, couriers, destination states). */
function Bottlenecks({ b, basePath, query, person }) {
  if (!b) return null;
  const hasAgeing = b.ageing.length > 0;
  const showSellers = !person && b.sellers.length > 0;
  const showCouriers = !person && b.couriers.length > 0;
  const showStates = !person && b.states.length > 0;
  if (!hasAgeing && !showSellers && !showCouriers && !showStates) return null;
  return (
    <section className="space-y-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Where orders get stuck · who slows them down</h2>
      <div className={cn("grid gap-4", hasAgeing && showSellers ? "xl:grid-cols-2" : "")}>
        {hasAgeing ? (
          <Card>
            <CardHeader title="Open orders by waiting time" description="Live: every open sub-order in the stage it is waiting in, by how long it has waited. Red = old." />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-micro uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-2 text-left font-semibold">Waiting for</th>
                    {b.ageBuckets.map((l) => (
                      <th key={l} className="px-2 py-2 text-right font-semibold">{l}</th>
                    ))}
                    <th className="px-4 py-2 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {b.ageing.map((a) => (
                    <tr key={a.id} className="border-b border-line/60 last:border-0">
                      <td className="px-4 py-2">
                        <Link href={recordsLink(basePath, query, "stage", a.id)} className="font-medium text-ink hover:text-brand-700 hover:underline">{a.label}</Link>
                      </td>
                      {a.buckets.map((n, i) => (
                        <td key={i} className={cn("px-2 py-2 text-right tabular", n ? AGE_TONE[i] : "text-ink-muted")}>{n || "·"}</td>
                      ))}
                      <td className="px-4 py-2 text-right font-semibold tabular">{a.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}
        {showSellers ? (
          <Card>
            <CardHeader title="Sellers slow to hand over" description={`Booked in the period, picked up later than the ${duration(b.pickupLimitHours ?? 24)} limit, or still waiting past it. Call these sellers first.`} />
            <MiniTable
              columns={[
                { key: "seller", label: "Seller", render: (r) => (r.sellerId ? <Link href={`/admin/vendors/${encodeURIComponent(r.sellerId)}`} className="block max-w-56 truncate font-medium text-brand-700 hover:underline" title={r.seller}>{r.seller}</Link> : r.seller) },
                { key: "booked", label: "Booked", align: "right" },
                { key: "onTimePct", label: "Picked on time", align: "right", render: (r) => (r.onTimePct == null ? "—" : <span className={cn("tabular", r.onTimePct >= 90 ? "text-success-ink" : r.onTimePct >= 60 ? "text-warning-ink" : "text-danger-ink")}>{r.onTime} of {r.picked}</span>) },
                { key: "medianHours", label: "Typical pickup", align: "right", render: (r) => duration(r.medianHours) },
                { key: "overdue", label: "Waiting now", align: "right", render: (r) => (r.waiting ? <span className={r.overdue ? "font-semibold text-danger-ink" : ""}>{r.waiting}{r.overdue ? ` (${r.overdue} late)` : ""}</span> : <span className="text-ink-muted">·</span>) },
              ]}
              rows={b.sellers.map((r) => ({ ...r, id: r.seller }))}
            />
          </Card>
        ) : null}
      </div>
      {showCouriers || showStates ? (
        <div className={cn("grid gap-4", showCouriers && showStates ? "xl:grid-cols-2" : "")}>
          {showCouriers ? (
            <Card>
              <CardHeader title="Courier comparison" description="Shipments booked in the period. Door to door = picked up → delivered." actions={<Link href="/admin/shipping/delhivery" className="text-small font-medium text-brand-700 hover:underline">Courier orders</Link>} />
              <MiniTable
                columns={[
                  { key: "courier", label: "Courier", render: (r) => <span className="font-medium text-ink">{r.courier}</span> },
                  { key: "shipments", label: "Shipments", align: "right" },
                  { key: "medianPickHours", label: "Typical pickup", align: "right", render: (r) => duration(r.medianPickHours) },
                  { key: "medianDoorHours", label: "Door to door", align: "right", render: (r) => duration(r.medianDoorHours) },
                  { key: "firstAttemptPct", label: "1st attempt", align: "right", render: (r) => fmtPct(r.firstAttemptPct) },
                  { key: "rtoPct", label: "RTO", align: "right", render: (r) => (r.rtoPct == null ? "—" : <span className={cn("tabular", r.rtoPct > 18 ? "font-medium text-danger-ink" : "")}>{fmtPct(r.rtoPct)} <span className="text-xs text-ink-muted">({r.rto})</span></span>) },
                ]}
                rows={b.couriers.map((r) => ({ ...r, id: r.courier }))}
              />
            </Card>
          ) : null}
          {showStates ? (
            <Card>
              <CardHeader
                title="Door-to-door time by state"
                description={`Delivered in the period. Your limit is ${duration(b.doorLimitHours)} (transit ${duration(b.doorLimitHours - (b.deliveryLimitHours ?? 12))} + delivery ${duration(b.deliveryLimitHours ?? 12)}); the courier's typical time is ${duration(b.doorMedianHours)}, 3 in 4 within ${duration(b.doorP75Hours)}.`}
                actions={<Link href="/admin/operations/rules" className="text-small font-medium text-brand-700 hover:underline">Edit limits</Link>}
              />
              <MiniTable
                columns={[
                  { key: "state", label: "State", render: (r) => <span className="font-medium text-ink">{r.state}</span> },
                  { key: "delivered", label: "Delivered", align: "right" },
                  { key: "medianHours", label: "Typical", align: "right", render: (r) => duration(r.medianHours) },
                  { key: "p90Hours", label: "Slowest 10%", align: "right", render: (r) => duration(r.p90Hours) },
                  { key: "withinPct", label: "Within limit", align: "right", render: (r) => <span className={cn("tabular", r.withinPct >= 80 ? "text-success-ink" : r.withinPct >= 50 ? "text-warning-ink" : "text-danger-ink")}>{fmtPct(r.withinPct)}</span> },
                ]}
                rows={b.states.map((r) => ({ ...r, id: r.state }))}
              />
            </Card>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const TILE_TONE = {
  danger: "text-danger-ink bg-danger-bg",
  warning: "text-warning-ink bg-warning-bg",
  success: "text-success-ink bg-success-bg",
  info: "text-info-ink bg-info-bg",
  brand: "text-brand-700 bg-brand-50",
};

function Tile({ icon: Icon, label, value, hint, tone, href }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-small font-medium text-ink-soft">{label}</p>
        <span className={cn("flex size-8 items-center justify-center rounded-lg", TILE_TONE[tone])}>
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-[28px] font-bold leading-none tabular text-ink">{formatNumber(value)}</p>
      <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>
    </>
  );
  const cls = "block rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]";
  return href ? (
    <Link href={href} className={cn(cls, "transition hover:-translate-y-0.5 hover:border-line-strong")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** data = opsSla() response. basePath + query = this page and its filters (links add ?alert=<type>#alerts). */
/** owner: the person's name when a manager views one person (labels say "<name>:" instead of "My"). */
/** afterHeadline: shown right below the score + headline cards (the Operations Dashboard puts "Deliveries on a day" there). */
/**
 * extra: { overview, team, trend } page sections. When given, the board is laid out in section tabs
 * (Operations Dashboard); without it, one long page (My Orders).
 */
export function OpsSlaBoard({ data, basePath, query = {}, activeAlert = "", compact = false, owner = "", afterHeadline = null, extra = null }) {
  if (!data) return null;
  const person = data.scope?.type === "person";
  const breached = data.alerts.filter((a) => a.severity === "breached").length;
  const waiting = data.journey.reduce((s, j) => s + (j.id === "call" ? 0 : j.waiting), 0);
  const highRisk = data.rto.risky.filter((r) => r.level === "High").length;
  const groups = GROUPS.map((g) => ({ ...g, kpis: data.kpis.filter((k) => k.group === g.id) })).filter((g) => g.kpis.length);
  const notes = data.dataNotes ?? {};
  // No sub-orders in the dates: point to the latest 30 days that have some (for one person: their latest
  // assigned order; assignments stopped on 21 Oct until auto-assign runs).
  const lastDate = person ? notes.lastOwnOrderDate : notes.lastOrderDate;
  const emptyPeriod = !notes.subOrders && lastDate && lastDate < data.period.from;
  const latestRange = emptyPeriod ? { ...query, from: minusDays(lastDate, 29), to: lastDate } : null;
  const who = owner || "you";

  const notices = (
    <>
      {emptyPeriod ? (
        <Notice tone="info">
          {person
            ? `No orders were assigned to ${who} between ${shortDate(data.period.from)} and ${shortDate(data.period.to)}: the latest is from ${shortDate(lastDate)}, because order assignment stopped on 21 Oct and restarts automatically with this release. `
            : `No orders were placed between ${shortDate(data.period.from)} and ${shortDate(data.period.to)}: the latest order in this database is from ${shortDate(lastDate)}. `}
          <Link href={`${basePath}?${new URLSearchParams(latestRange)}`} className="font-medium underline">
            Show {shortDate(latestRange.from)} – {shortDate(latestRange.to)}
          </Link>
        </Notice>
      ) : null}
      {person && !notes.subOrders && !lastDate ? (
        <Notice tone="info">No orders have been assigned to {who} yet. New orders are assigned automatically every 10 minutes to each active ops person.</Notice>
      ) : null}
    </>
  );

  /* Headline: SLA score + what needs action now. */
  const headline = (
    <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
      <ScoreCard score={data.score} person={person} owner={owner} />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
        <Tile icon={AlarmClock} label="Past time limit now" value={breached} hint="Open items over their stage limit" tone={breached ? "danger" : "success"} href={alertLink(basePath, query, "breached")} />
        <Tile icon={Truck} label="Paid, not booked" value={data.toProcess?.waiting ?? 0} hint={`${data.toProcess?.overdue ?? 0} past the booking limit · ${waiting} open in all stages`} tone={data.toProcess?.overdue ? "warning" : "info"} href="#process" />
        <Tile icon={ShieldAlert} label="High RTO risk" value={highRisk} hint={`Open orders · shop-wide RTO ${data.rto.baseRatePct}%`} tone={highRisk ? "warning" : "success"} href="#rto" />
        <Tile
          icon={PackageSearch}
          label="Sub-orders in period"
          value={notes.subOrders ?? 0}
          hint={notes.courierScansPct == null ? "Timed from order data" : `${notes.courierScansPct}% timed by courier scans`}
          tone="brand"
        />
      </div>
    </div>
  );

  const process = <ProcessQueue q={data.toProcess} person={person} owner={owner} basePath={basePath} query={query} />;
  const plan = <GreenPlan data={data} basePath={basePath} query={query} />;

  const journey = (
    <section id="journey" className="scroll-mt-32">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Order journey · time per stage</h2>
        <p data-card-desc className="text-[11px] text-ink-muted">On time = finished within the stage limit · waiting = open now · booking limit counts working hours ({data.workHours}, Sundays off)</p>
      </div>
      <Journey stages={data.journey} basePath={basePath} query={query} />
    </section>
  );

  const scorecards = (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">KPI scorecard</h2>
        <p className="flex flex-wrap items-center gap-1 text-[11px] text-ink-muted">
          <Info className="size-3.5" aria-hidden />
          <span data-card-desc>KPI = target (black tick) · KRI = safe limit (red dashed tick): past it is a breach that needs action now. Change vs {shortDate(data.period.previousFrom)} – {shortDate(data.period.previousTo)}.</span>
          <Link href="/admin/operations/team/setup" className="font-medium text-brand-700 hover:underline">
            Edit targets
          </Link>
        </p>
      </div>
      <div className={cn("grid gap-4", groups.length >= 3 ? "xl:grid-cols-3" : "xl:grid-cols-2")}>
        {groups.map((g) => (
          <Scorecard key={g.id} group={g} kpis={g.kpis} basePath={basePath} query={query} />
        ))}
      </div>
    </section>
  );

  const alertsPanel = (
    <section id="alerts" className="scroll-mt-32">
      <AlertsPanel alerts={data.alerts} counts={data.alertCounts} initial={activeAlert} person={person} owner={owner} compact={compact} />
    </section>
  );
  const bottlenecks = <Bottlenecks b={data.bottlenecks} basePath={basePath} query={query} person={person} />;
  const rto = <RtoSection rto={data.rto} person={person} />;
  const team = person || !data.team?.length ? null : <TeamTable rows={data.team} />;

  if (extra) {
    const toBook = data.toProcess?.waiting ?? 0;
    const lateBook = data.toProcess?.overdue ?? 0;
    const tabs = [
      { id: "overview", label: "Overview", icon: "overview", content: <>{headline}{afterHeadline}{extra.overview}{plan}</> },
      { id: "todo", label: "To do now", icon: "todo", count: toBook, tone: lateBook ? "danger" : "info", content: process },
      { id: "alerts", label: "Alerts", icon: "alerts", count: data.alerts.length, tone: breached ? "danger" : "warning", content: alertsPanel },
      { id: "performance", label: "Speed & targets", icon: "performance", content: <>{journey}{scorecards}</> },
      { id: "bottlenecks", label: "Where orders get stuck", icon: "bottlenecks", content: bottlenecks },
      { id: "rto", label: "Return risk (RTO)", icon: "rto", count: highRisk, tone: "warning", content: rto },
      { id: "team", label: "Team", icon: "team", content: <>{team}{extra.team}</> },
      { id: "trend", label: "Trend", icon: "trend", content: extra.trend },
    ];
    return (
      <div className="space-y-4">
        {notices}
        <DashboardTabs tabs={tabs} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notices}
      {headline}
      {afterHeadline}
      {process}
      {plan}
      {journey}
      {scorecards}
      {alertsPanel}
      {bottlenecks}
      {rto}
      {team}
    </div>
  );
}
