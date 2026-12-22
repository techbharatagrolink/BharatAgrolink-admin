"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { salesTargetDetailsAction } from "@/lib/actions/admin/sales-targets";
import { dayLabel, monthLabel, rupees } from "./target-format";

/** The order's details page: Manage Orders for a manual order, Bulk Orders for a bulk order. */
const orderHref = (l) => (l.source === "B2B" ? `/admin/bulk-orders/orders/${encodeURIComponent(l.orderId)}` : `/admin/orders/${encodeURIComponent(l.orderId)}`);

/*
 * KPI card pop-up over the CRM Lead Sheet (no page change): order-level sales records, day-by-day performance
 * with how each target was worked out, and target / calendar changes with their reasons. Past months are
 * available for history.
 */

const TABS = [
  { key: "orders", label: "Orders" },
  { key: "daily", label: "Daily performance" },
  { key: "adjustments", label: "Adjustments & history" },
];

function lastMonths(current, n = 12) {
  const [y, m] = current.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    return { value, label: monthLabel(value) };
  });
}

export function TargetDetailModal({ view, onClose, summary }) {
  const open = Boolean(view);
  return (
    <Dialog open={open} onClose={onClose} size="xl" title={`${summary.agent.name} · sales target details`} description={`${summary.agent.roleLabel} · ${rupees(summary.baseDaily)} a working day × ${summary.workingDays} days = ${rupees(summary.monthlyTarget)}`}>
      {open && <DetailBody key={`${view.type}-${view.scope}`} initialType={view.type} initialScope={view.scope} summary={summary} />}
    </Dialog>
  );
}

function DetailBody({ initialType, initialScope, summary }) {
  const [type, setType] = useState(initialType);
  const [scope, setScope] = useState(initialScope);
  const [month, setMonth] = useState(summary.month);
  const [loaded, setLoaded] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const effectiveScope = month === summary.month ? scope : "month";
  // What is on screen must belong to the tab, scope and month now picked: right after a tab switch the previous
  // tab's data is still in state, and drawing it with the new tab's view breaks (different shape).
  const requestKey = `${summary.agent.id}|${type}|${effectiveScope}|${month}|${attempt}`;
  const state = loaded?.key === requestKey ? loaded : { loading: true };

  useEffect(() => {
    let live = true;
    salesTargetDetailsAction({ agentId: summary.agent.id, type, scope: effectiveScope, month }).then((r) => {
      if (live) setLoaded(r.ok ? { key: requestKey, data: r.data } : { key: requestKey, error: r.message || "Could not load the details." });
    });
    return () => {
      live = false;
    };
  }, [summary.agent.id, type, effectiveScope, month, requestKey]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Details" className="flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={type === tab.key}
              onClick={() => setType(tab.key)}
              className={cn("rounded-md px-3 py-1.5 text-xs font-medium", type === tab.key ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink")}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <Select className="ml-auto w-44 max-sm:ml-0 max-sm:w-full" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" options={lastMonths(summary.month)} />
      </div>

      {type === "orders" && month === summary.month && (
        <div className="flex gap-1 text-xs">
          {[
            ["month", "This month"],
            ["today", "Today"],
          ].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={scope === key} onClick={() => setScope(key)} className={cn("rounded-full border px-3 py-1", scope === key ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-ink-muted")}>
              {label}
            </button>
          ))}
        </div>
      )}

      {state.loading ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      ) : state.error ? (
        <ErrorState title="Details could not be loaded" description={state.error} onRetry={() => setAttempt((n) => n + 1)} className="py-8" />
      ) : type === "orders" ? (
        <OrdersView data={state.data} />
      ) : type === "daily" ? (
        <DailyView data={state.data} summary={summary} />
      ) : (
        <AdjustmentsView data={state.data} />
      )}
    </div>
  );
}

const th = "px-3 py-2 text-left text-micro font-semibold tracking-wide text-ink-muted uppercase whitespace-nowrap";
const td = "px-3 py-2 align-top whitespace-nowrap tabular-nums";

function Table({ children }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[36rem] text-sm">{children}</table>
    </div>
  );
}

function OrdersView({ data: raw }) {
  const data = { ...raw, lines: raw?.lines ?? [], totals: raw?.totals ?? { orders: 0, eligible: 0, adjustments: 0, net: 0 } };
  if (!data.lines.length) return <EmptyState title="No orders placed" description={data.scope === "today" ? "No orders placed today yet." : "No orders placed this month yet."} className="py-8" />;
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-muted">
        Every order this agent placed in the admin panel (Create Manual Order) and every bulk order, with the exact Total that Manage Orders (or the bulk order page: items + GST) shows. Cancelled, rejected and RTO orders are listed too: their amount shows under &quot;Not counted&quot; and is left out of the target, on the date the order was placed. Refunds are left out the same way.
      </p>
      <Table>
        <thead className="bg-surface-muted">
          <tr>
            <th className={th}>Order</th>
            <th className={th}>Product</th>
            <th className={th}>Order date</th>
            <th className={th}>Status</th>
            <th className={cn(th, "text-right")} title="The order's Total as Manage Orders / the bulk order page shows it">Order total</th>
            <th className={cn(th, "text-right")} title="Cancelled, rejected, RTO or refunded: left out of the target">Not counted</th>
            <th className={cn(th, "text-right")} title="What counts toward the target (Achieved)">Counted</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.lines.map((l) => (
            <tr key={l.key} className={cn(l.lost + l.refunded > 0 && !l.net && "bg-danger-bg/40")}>
              <td className={td}>
                <Link
                  href={orderHref(l)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={l.source === "B2B" ? "Open this bulk order in a new tab" : "Open this order in Manage Orders (new tab)"}
                  className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                >
                  {l.orderId}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </Link>{" "}
                <Badge tone={l.source === "B2B" ? "info" : "neutral"}>{l.source === "B2B" ? "Bulk order" : "Manual order"}</Badge>
              </td>
              <td className={cn(td, "max-w-56 truncate whitespace-normal")}>{l.product || "—"}{l.qty ? ` × ${l.qty}` : ""}</td>
              <td className={td}>{dayLabel(l.placedOn)}</td>
              <td className={cn(td, "max-w-40 truncate whitespace-normal")}>
                <OrderStatus line={l} />
              </td>
              <td className={cn(td, "text-right")}>{rupees(l.eligible)}</td>
              <td className={cn(td, "text-right", l.lost + l.refunded > 0 && "text-danger-ink")}>
                {l.lost + l.refunded > 0 ? rupees(l.lost + l.refunded) : "—"}
                {l.lost + l.refunded > 0 && <span className="block text-micro text-ink-muted">{lostReason(l)}</span>}
              </td>
              <td className={cn(td, "text-right font-semibold text-ink", !l.net && "text-ink-muted")}>{rupees(l.net)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-surface-muted font-semibold">
          <tr>
            <td className={td} colSpan={4}>
              {data.totals.orders} order{data.totals.orders === 1 ? "" : "s"} counted
              {data.totals.lostOrders ? <span className="font-normal text-ink-muted"> · {data.totals.lostOrders} cancelled / RTO / refunded</span> : null}
            </td>
            <td className={cn(td, "text-right")}>{rupees(data.totals.eligible)}</td>
            <td className={cn(td, "text-right", data.totals.lost > 0 && "text-danger-ink")}>{data.totals.lost ? rupees(data.totals.lost) : "—"}</td>
            <td className={cn(td, "text-right")}>{rupees(data.totals.net)}</td>
          </tr>
        </tfoot>
      </Table>
    </div>
  );
}

const titleCase = (v) => String(v ?? "").toLowerCase().replace(/(^|[\s/-])\w/g, (c) => c.toUpperCase());

/** Why an order's amount is not counted: "RTO", "Cancelled", "Refunded" ... */
function lostReason(l) {
  const parts = (l.lostStatuses ?? []).map((s) => (/^RTO/.test(s) ? "RTO" : titleCase(s)));
  if (l.refunded > 0) parts.push("Refunded");
  return [...new Set(parts)].join(", ") || "Not counted";
}

/** The order's status now; red when it no longer counts. */
function OrderStatus({ line: l }) {
  const statuses = String(l.status ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!statuses.length) return "—";
  const gone = !l.net && l.lost + l.refunded > 0;
  return <Badge tone={gone ? "danger" : l.lost + l.refunded > 0 ? "warning" : "neutral"}>{[...new Set(statuses.map(titleCase))].join(", ")}</Badge>;
}

const DAY_STATUS = {
  CLOSED: { label: "Closed", tone: "neutral" },
  OPEN: { label: "Today", tone: "info" },
  UPCOMING: { label: "Upcoming", tone: "neutral" },
  NOT_RECORDED: { label: "Not recorded", tone: "warning" },
};

/** Where a day's sales came from: manual orders and bulk orders (only shown when there were any). */
function SourceSplit({ sources }) {
  const n = (count) => (count ? ` (${count} order${count === 1 ? "" : "s"})` : "");
  const parts = [
    sources?.manual || sources?.manualOrders ? `Manual ${rupees(sources.manual)}${n(sources.manualOrders)}` : null,
    sources?.bulk || sources?.bulkOrders ? `Bulk ${rupees(sources.bulk)}${n(sources.bulkOrders)}` : null,
  ].filter(Boolean);
  const lost = sources?.lost ? (
    <span className="block text-micro text-danger-ink" title="Cancelled, rejected, RTO or refunded orders placed this day: left out of Achieved">
      Not counted {rupees(sources.lost)}
      {n(sources.lostOrders)} · cancelled / RTO
    </span>
  ) : null;
  if (!parts.length && !lost) return null;
  return (
    <>
      {parts.length ? <span className="block text-micro text-ink-muted">{parts.join(" · ")}</span> : null}
      {lost}
    </>
  );
}

function DailyView({ data: raw, summary }) {
  const data = { ...raw, rows: raw?.rows ?? [], offDaySales: raw?.offDaySales ?? [] };
  const isCurrent = data.month === summary.month;
  return (
    <div className="space-y-3">
      <div className="grid gap-2 rounded-lg border border-line bg-surface-muted p-3 text-sm sm:grid-cols-3">
        <p>
          <span className="block text-micro text-ink-muted uppercase">Monthly target</span>
          {rupees(data.monthlyTarget)} <span className="text-xs text-ink-muted">({rupees(data.baseDaily)} × {data.workingDays} days)</span>
        </p>
        {data.outcome && data.outcome !== "OPEN" ? (
          <p>
            <span className="block text-micro text-ink-muted uppercase">Month result</span>
            <Badge tone={data.outcome === "ACHIEVED" ? "success" : "danger"}>{data.outcome === "ACHIEVED" ? "Achieved" : "Not achieved"}</Badge>{" "}
            {rupees(data.finalDelivered)} sold{data.shortfall > 0 ? `, shortfall ${rupees(data.shortfall)}` : ""}
          </p>
        ) : isCurrent && summary.isWorkingDay ? (
          <p className="sm:col-span-2">
            <span className="block text-micro text-ink-muted uppercase">How today&apos;s target is worked out</span>
            ({rupees(summary.monthlyTarget)} − {rupees(summary.todayDeliveredBefore)} sold before today) ÷ {summary.todayDaysLeft} working day{summary.todayDaysLeft === 1 ? "" : "s"} left
            {" "}= {rupees(summary.todayRemainingBefore)} ÷ {summary.todayDaysLeft}
            {summary.todayCarry > 0 ? " " : `, below the ${rupees(summary.todayBase)} base, so the base applies `}= <strong>{rupees(summary.todayTarget)}</strong>
          </p>
        ) : null}
      </div>
      <p className="text-xs text-ink-muted">
        Achieved is the Total (as in Manage Orders) of the orders the agent placed that day; Delivered (for reference only) is what was delivered that day. Each day&apos;s target is the monthly target (daily target × working days) still open, shared equally over the working days left (today included). A missed amount is added to the following days; extra sales are taken off them equally, below the daily target too. The last working day takes the exact remainder. Closed days keep their target.
      </p>
      {!data.rows.length ? (
        <EmptyState title="No working days" description="This month has no working days for this agent." className="py-8" />
      ) : (
        <Table>
          <thead className="bg-surface-muted">
            <tr>
              <th className={th}>Day</th>
              <th className={cn(th, "text-right")}>Target</th>
              <th className={cn(th, "text-right")}>Achieved (orders placed)</th>
              <th className={cn(th, "text-right")} title="Orders delivered that day. Shown for reference; targets and pending use orders placed.">Delivered</th>
              <th className={cn(th, "text-right")}>Pending</th>
              <th className={cn(th, "text-right")}>Days left</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.rows.map((r) => {
              // a past day: met or missed its target
              const status =
                r.status === "CLOSED" && r.target != null
                  ? (r.achieved ?? 0) >= r.target
                    ? { label: "Met", tone: "success" }
                    : { label: "Missed", tone: "danger" }
                  : DAY_STATUS[r.status] ?? DAY_STATUS.UPCOMING;
              return (
                <tr key={r.date} className={r.status === "OPEN" ? "bg-brand-50/40" : undefined}>
                  <td className={td}>{dayLabel(r.date)}</td>
                  <td className={cn(td, "text-right")}>
                    {r.target != null ? (
                      <>
                        {rupees(r.target)}
                        {r.carry > 0 && <span className="block text-micro text-ink-muted">{rupees(r.base)} + {rupees(r.carry)}</span>}
                        {r.carry < 0 && <span className="block text-micro text-success-ink">{rupees(r.base)} − {rupees(-r.carry)}</span>}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={cn(td, "text-right", r.target != null && r.achieved >= r.target ? "text-success-ink" : undefined)}>
                    {rupees(r.achieved ?? r.achievedNow ?? 0)}
                    {r.achievedAtClose != null && r.achievedAtClose !== r.achieved && <span className="block text-micro text-ink-muted">{rupees(r.achievedAtClose)} when the day closed</span>}
                    <SourceSplit sources={r.sources} />
                  </td>
                  <td className={cn(td, "text-right text-ink-muted")}>
                    {rupees(r.delivered?.amount ?? 0)}
                    <SourceSplit sources={r.delivered} />
                  </td>
                  <td className={cn(td, "text-right", r.pending > 0 && "text-danger-ink")}>{r.pending != null ? rupees(r.pending) : "—"}</td>
                  <td className={cn(td, "text-right")}>{r.daysLeft ?? "—"}</td>
                  <td className={td}>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {data.offDaySales?.length > 0 && (
        <p className="text-xs text-ink-muted">
          Also sold on days off (counted toward the month): {data.offDaySales.map((s) => `${dayLabel(s.date)} ${rupees(s.amount)}`).join(", ")}
        </p>
      )}
    </div>
  );
}

const ACTIONS = {
  AGENT_OVERRIDE: "Agent target changed",
  ROLE_DEFAULT: "Role default changed",
  CALENDAR_ADD: "Calendar day added",
  CALENDAR_REMOVE: "Calendar day removed",
};

const KIND = { HOLIDAY: "Holiday", LEAVE: "Leave", WORKING_DAY: "Extra working day" };

function change(before, after) {
  const fmt = (v) => {
    if (!v) return "—";
    if (v.monthlyTarget != null || v.baseDaily != null)
      return [v.monthlyTarget != null && `${rupees(v.monthlyTarget)}/month`, v.baseDaily != null && `${rupees(v.baseDaily)}/day`].filter(Boolean).join(", ") + (v.from ? ` from ${v.from}` : "");
    if (v.date) return `${dayLabel(v.date)} ${KIND[v.kind] ?? v.kind}`;
    return "—";
  };
  return `${fmt(before)} → ${fmt(after)}`;
}

function AdjustmentsView({ data: raw }) {
  const data = { months: raw?.months ?? [], calendar: raw?.calendar ?? [], audit: raw?.audit ?? [] };
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-ink">Monthly history</h3>
        {!data.months.length ? (
          <EmptyState title="No months yet" className="py-6" />
        ) : (
          <Table>
            <thead className="bg-surface-muted">
              <tr>
                <th className={th}>Month</th>
                <th className={cn(th, "text-right")}>Daily base</th>
                <th className={cn(th, "text-right")}>Days</th>
                <th className={cn(th, "text-right")}>Target</th>
                <th className={cn(th, "text-right")}>Sales</th>
                <th className={cn(th, "text-right")}>Shortfall</th>
                <th className={th}>Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.months.map((m) => (
                <tr key={m.month}>
                  <td className={td}>{monthLabel(m.month)}</td>
                  <td className={cn(td, "text-right")}>
                    {rupees(m.baseDaily)}
                    {m.source === "OVERRIDE" && <span className="block text-micro text-ink-muted">set for agent</span>}
                  </td>
                  <td className={cn(td, "text-right")}>{m.workingDays}</td>
                  <td className={cn(td, "text-right")}>{rupees(m.monthlyTarget)}</td>
                  <td className={cn(td, "text-right")}>{m.finalDelivered != null ? rupees(m.finalDelivered) : "In progress"}</td>
                  <td className={cn(td, "text-right", m.shortfall > 0 && "text-danger-ink")}>{m.shortfall != null ? rupees(m.shortfall) : "—"}</td>
                  <td className={td}>
                    <Badge tone={m.outcome === "ACHIEVED" ? "success" : m.outcome === "UNACHIEVED" ? "danger" : "info"}>{m.outcome === "OPEN" ? "Open" : m.outcome === "ACHIEVED" ? "Achieved" : "Not achieved"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-ink">Calendar this month</h3>
        {!data.calendar.length ? (
          <p className="text-sm text-ink-muted">Monday to Saturday, no holidays or leave recorded.</p>
        ) : (
          <ul className="flex flex-wrap gap-2 text-xs">
            {data.calendar.map((c) => (
              <li key={c.id} className="rounded-full border border-line px-3 py-1">
                {dayLabel(c.date)} · {KIND[c.kind] ?? c.kind}
                {c.scope === "everyone" ? " (everyone)" : ""}
                {c.note ? ` · ${c.note}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-ink">Target changes</h3>
        {!data.audit.length ? (
          <p className="text-sm text-ink-muted">No target changes recorded.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {data.audit.map((a) => (
              <li key={a.id} className="space-y-0.5 px-3 py-2 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{ACTIONS[a.action] ?? a.action}</span>
                  <span className="text-xs text-ink-muted">
                    {formatDateTime(a.at)} · {a.by}
                    {a.month ? ` · ${monthLabel(a.month)}` : ""}
                  </span>
                </p>
                <p className="text-xs text-ink-soft">{change(a.before, a.after)}</p>
                <p className="text-xs text-ink-muted">Reason: {a.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
