"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { GridTable } from "@/components/data-table/grid-table";
import { MobileCards } from "@/components/data-table/mobile-cards";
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
  { key: "orders", label: "Orders", short: "Orders" },
  { key: "daily", label: "Daily performance", short: "Daily" },
  { key: "adjustments", label: "Adjustments & history", short: "History" },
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
        {/* phones: three equal tabs on one row (short names), the month picker full width under them */}
        <div role="tablist" aria-label="Details" className="grid w-full grid-cols-3 gap-1 rounded-lg bg-surface-muted p-1 sm:flex sm:w-auto sm:flex-wrap">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={type === tab.key}
              onClick={() => setType(tab.key)}
              className={cn("rounded-md px-2 py-2 text-center text-xs font-medium sm:px-3 sm:py-1.5", type === tab.key ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink")}
            >
              <span className="sm:hidden">{tab.short}</span>
              <span className="hidden sm:inline">{tab.label}</span>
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
        <OrdersView data={state.data} isSuperAdmin={Boolean(summary?.permissions?.canViewDelivery)} />
      ) : type === "daily" ? (
        <DailyView data={state.data} summary={summary} />
      ) : (
        <AdjustmentsView data={state.data} />
      )}
    </div>
  );
}

const th = "px-2 py-2 text-left text-[11px] font-semibold tracking-[0.03em] text-ink-muted uppercase leading-tight";
const td = "px-2 py-2 align-top tabular-nums";

function Table({ children }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <table className="w-full table-auto text-xs">{children}</table>
    </div>
  );
}

/** The order id, opening the order (Manage Orders / Bulk Orders) in a new tab for super admins only. */
function OrderLink({ line: l, allowLink = true }) {
  if (!allowLink) return <span className="font-medium break-all text-ink">{l.orderId}</span>;
  return (
    <Link
      href={orderHref(l)}
      target="_blank"
      rel="noopener noreferrer"
      title={l.source === "B2B" ? "Open this bulk order in a new tab" : "Open this order in Manage Orders (new tab)"}
      className="inline-flex items-center gap-1 font-medium break-all text-brand-700 hover:underline"
    >
      {l.orderId}
      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
    </Link>
  );
}

/** A table's totals row on phones: label / value lines under the cards. */
function MobileTotals({ items }) {
  return (
    <dl className="rounded-lg border border-line bg-surface-muted px-3 py-1 text-table md:hidden">
      {items.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
          <dt className="font-semibold text-ink-soft">{label}</dt>
          <dd className="text-right font-semibold text-ink tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OrdersView({ data: raw, isSuperAdmin = false }) {
  const data = { ...raw, lines: raw?.lines ?? [], totals: raw?.totals ?? { orders: 0, eligible: 0, adjustments: 0, net: 0 } };
  if (!data.lines.length) return <EmptyState title="No orders placed" description={data.scope === "today" ? "No orders placed today yet." : "No orders placed this month yet."} className="py-8" />;
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-muted">
        Every order this agent placed in the admin panel (Create Manual Order) and every bulk order, with the exact Total that Manage Orders (or the bulk order page: items + GST) shows. &quot;Counted&quot; shows an order&apos;s amount only once it is delivered (₹0 until then, with the amount awaiting delivery under it). Cancelled, rejected and RTO orders are listed too, under &quot;Not counted&quot;; refunds the same way. Achieved and the targets in Daily performance still count every order on the day it was placed.
      </p>
      <MobileCards
        className="md:hidden"
        rows={data.lines}
        rowKey="key"
        rowClassName={(l) => (l.lost + l.refunded > 0 && !l.net ? "bg-danger-bg/40" : undefined)}
        lead={(l) => (
          <span className="flex flex-wrap items-center gap-1.5">
            <OrderLink line={l} allowLink={isSuperAdmin} />
            <Badge tone={l.source === "B2B" ? "info" : "neutral"}>{l.source === "B2B" ? "Bulk order" : "Manual order"}</Badge>
          </span>
        )}
        badge={(l) => <OrderStatus line={l} />}
        lines={[
          { key: "product", label: "Product", render: (l) => (l.product ? `${l.product}${l.qty ? ` × ${l.qty}` : ""}` : null) },
          { key: "date", label: "Order date", render: (l) => dayLabel(l.placedOn) },
        ]}
        tiles={[
          { key: "total", label: "Order total", render: (l) => rupees(l.eligible) },
          {
            key: "counted",
            label: "Counted",
            render: (l) => (
              <span className={l.delivered > 0 ? "text-success-ink" : "text-ink-muted"}>
                {rupees(l.delivered ?? 0)}
                {l.net - (l.delivered ?? 0) > 0 && <span className="block text-micro font-normal text-warning-ink">{rupees(l.net - (l.delivered ?? 0))} awaiting delivery</span>}
              </span>
            ),
          },
          {
            key: "lost",
            label: "Not counted",
            render: (l) =>
              l.lost + l.refunded > 0 ? (
                <span className="text-danger-ink">
                  {rupees(l.lost + l.refunded)}
                  <span className="block text-micro font-normal text-ink-muted">{lostReason(l)}</span>
                </span>
              ) : null,
          },
        ]}
      />
      <MobileTotals
        items={[
          [`${data.lines.length} order${data.lines.length === 1 ? "" : "s"}`, `${data.totals.deliveredOrders ?? 0} delivered${data.totals.lostOrders ? ` · ${data.totals.lostOrders} cancelled / RTO` : ""}`],
          ["Order total", rupees(data.totals.eligible)],
          ["Counted (delivered)", rupees(data.totals.delivered ?? 0)],
          ...(data.totals.awaiting > 0 ? [["Awaiting delivery", rupees(data.totals.awaiting)]] : []),
          ...(data.totals.lost > 0 ? [["Not counted", rupees(data.totals.lost)]] : []),
        ]}
      />
      <div className="hidden md:block">
      <Table>
        <thead className="bg-surface-muted">
          <tr>
            <th className={th}>Order</th>
            <th className={th}>Product</th>
            <th className={th}>Order date</th>
            <th className={th}>Status</th>
            <th className={cn(th, "text-right")} title="The order's Total as Manage Orders / the bulk order page shows it">Order total</th>
            <th className={cn(th, "text-right")} title="Cancelled, rejected, RTO or refunded: left out of the target">Not counted</th>
            <th className={cn(th, "text-right")} title="Counted once the order is delivered; ₹0 until then">Counted</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.lines.map((l) => (
            <tr key={l.key} className={cn(l.lost + l.refunded > 0 && !l.net && "bg-danger-bg/40")}>
              <td className={td}>
                <div className="flex flex-col items-start gap-1">
                  <OrderLink line={l} allowLink={isSuperAdmin} />
                  <Badge tone={l.source === "B2B" ? "info" : "neutral"}>{l.source === "B2B" ? "Bulk order" : "Manual order"}</Badge>
                </div>
              </td>
              <td className={cn(td, "max-w-44 break-words")}>{l.product || "—"}{l.qty ? ` × ${l.qty}` : ""}</td>
              <td className={cn(td, "whitespace-nowrap")}>{dayLabel(l.placedOn)}</td>
              <td className={cn(td, "max-w-36")}>
                <OrderStatus line={l} />
              </td>
              <td className={cn(td, "text-right")}>{rupees(l.eligible)}</td>
              <td className={cn(td, "text-right", l.lost + l.refunded > 0 && "text-danger-ink")}>
                {l.lost + l.refunded > 0 ? rupees(l.lost + l.refunded) : "—"}
                {l.lost + l.refunded > 0 && <span className="block text-micro text-ink-muted">{lostReason(l)}</span>}
              </td>
              <td className={cn(td, "text-right font-semibold", l.delivered > 0 ? "text-success-ink" : "text-ink-muted")}>
                {rupees(l.delivered ?? 0)}
                {l.net - (l.delivered ?? 0) > 0 && <span className="block text-micro font-normal text-warning-ink">{rupees(l.net - (l.delivered ?? 0))} awaiting delivery</span>}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-surface-muted font-semibold">
          <tr>
            <td className={td} colSpan={4}>
              {data.lines.length} order{data.lines.length === 1 ? "" : "s"}
              <span className="font-normal text-ink-muted">
                {" "}· {data.totals.deliveredOrders ?? 0} delivered{data.totals.lostOrders ? ` · ${data.totals.lostOrders} cancelled / RTO / refunded` : ""}
              </span>
            </td>
            <td className={cn(td, "text-right")}>{rupees(data.totals.eligible)}</td>
            <td className={cn(td, "text-right", data.totals.lost > 0 && "text-danger-ink")}>{data.totals.lost ? rupees(data.totals.lost) : "—"}</td>
            <td className={cn(td, "text-right text-success-ink")}>
              {rupees(data.totals.delivered ?? 0)}
              {data.totals.awaiting > 0 && <span className="block text-micro font-normal text-warning-ink">{rupees(data.totals.awaiting)} awaiting delivery</span>}
            </td>
          </tr>
        </tfoot>
      </Table>
      </div>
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

/** One colour per order stage, so the status reads at a glance. */
const STATUS_STYLES = [
  [/rto|return to origin/i, "bg-rose-100 text-rose-800", "bg-rose-600"],
  [/cancel|reject|fail/i, "bg-red-100 text-red-700", "bg-red-600"],
  [/refund|return/i, "bg-orange-100 text-orange-800", "bg-orange-500"],
  [/^delivered|order delivered|completed|shipped\/delivered/i, "bg-emerald-100 text-emerald-800", "bg-emerald-600"],
  [/out for delivery/i, "bg-teal-100 text-teal-800", "bg-teal-600"],
  [/transit|shipped|dispatch|picked/i, "bg-violet-100 text-violet-800", "bg-violet-600"],
  [/pack|ready|manifest/i, "bg-indigo-100 text-indigo-800", "bg-indigo-600"],
  [/confirm|accept|process/i, "bg-sky-100 text-sky-800", "bg-sky-600"],
  [/new|placed|created|pending/i, "bg-amber-100 text-amber-800", "bg-amber-500"],
];
const styleOf = (status) => STATUS_STYLES.find(([re]) => re.test(status)) ?? [null, "bg-neutral-bg text-neutral-ink", "bg-neutral-ink"];

/** The order's status now (each product's for a manual order), one coloured chip per status. */
function OrderStatus({ line: l }) {
  const statuses = [...new Set(String(l.status ?? "").split(",").map((x) => titleCase(x.trim())).filter(Boolean))];
  if (!statuses.length) return "—";
  return (
    <span className="flex flex-wrap gap-1">
      {statuses.map((st) => {
        const [, chip, dot] = styleOf(st);
        return (
          <span key={st} className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-micro font-medium leading-5 whitespace-nowrap", chip)}>
            <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" />
            {st}
          </span>
        );
      })}
    </span>
  );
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

/** A day's Met / Missed (past days) or Today / Upcoming. */
function dayStatusOf(r) {
  if (r.status === "CLOSED" && r.target != null) return (r.achieved ?? 0) >= r.target ? { label: "Met", tone: "success" } : { label: "Missed", tone: "danger" };
  return DAY_STATUS[r.status] ?? DAY_STATUS.UPCOMING;
}

/** Daily rows with plain values, so the grid can sort and filter every column. */
const dailyRows = (rows) =>
  rows.map((r) => ({
    ...r,
    day: dayLabel(r.date),
    achievedAmount: r.achieved ?? r.achievedNow ?? 0,
    deliveredAmount: r.delivered?.amount ?? 0,
    statusLabel: dayStatusOf(r).label,
  }));

const money2 = (v) => (v == null ? -Infinity : Number(v));

/** Daily performance in the admin panel's fitted table (clean layout; order links restricted to super admins). */
function buildDailyColumns(onInspectDay, isSuperAdmin = false) {
  return [
    {
      key: "day",
      label: "Day",
      width: 96,
      minWidth: 88,
      sortValue: (r) => r.date,
      render: (r) => (
        <span className={cn("font-medium text-ink", r.status === "OPEN" && "text-brand-700")}>
          {r.day}
          {r.status === "OPEN" && <span className="block text-micro font-normal text-brand-700">Today</span>}
        </span>
      ),
    },
    {
      key: "target",
      label: "Target",
      type: "currency",
      align: "right",
      width: 100,
      minWidth: 92,
      sortValue: (r) => money2(r.target),
      render: (r) =>
        r.target != null ? (
          <span className="tabular-nums">
            {rupees(r.target)}
            {r.carry > 0 && <span className="block text-micro text-ink-muted">{rupees(r.base)} + {rupees(r.carry)}</span>}
            {r.carry < 0 && <span className="block text-micro text-success-ink">{rupees(r.base)} − {rupees(-r.carry)}</span>}
          </span>
        ) : (
          <span className="text-ink-muted">—</span>
        ),
    },
    {
      key: "achievedAmount",
      label: "Achieved (orders placed)",
      type: "currency",
      align: "right",
      width: 170,
      minWidth: 130,
      wrap: true,
      render: (r) => {
        const orderCount = (r.sources?.orders ?? 0) + (r.sources?.lostOrders ?? 0);
        return (
          <span className={cn("tabular-nums", r.target != null && r.achievedAmount >= r.target && r.achievedAmount > 0 && "text-success-ink")}>
            {rupees(r.achievedAmount)}
            <SourceSplit sources={r.sources} />
            {isSuperAdmin && orderCount > 0 && (
              <button
                type="button"
                onClick={() => onInspectDay(r, "achieved")}
                className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-micro font-medium text-brand-700 hover:underline cursor-pointer"
                title={`View ${r.day} achieved order details`}
              >
                <span>View {orderCount} order{orderCount === 1 ? "" : "s"} ({r.day})</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </button>
            )}
          </span>
        );
      },
    },
    {
      key: "deliveredAmount",
      label: "Delivery after discount amt",
      type: "currency",
      align: "right",
      width: 170,
      minWidth: 130,
      wrap: true,
      render: (r) => {
        const orderCount = r.delivered?.orders ?? 0;
        return (
          <span className="tabular-nums text-ink-muted" title="Order grand total after discount delivered that day. Shown for reference; targets and pending use orders placed.">
            {rupees(r.deliveredAmount)}
            <SourceSplit sources={r.delivered} />
            {isSuperAdmin && orderCount > 0 && (
              <button
                type="button"
                onClick={() => onInspectDay(r, "delivered")}
                className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-micro font-medium text-brand-700 hover:underline cursor-pointer"
                title={`View ${r.day} delivery after discount details`}
              >
                <span>View {orderCount} order{orderCount === 1 ? "" : "s"} ({r.day})</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </button>
            )}
          </span>
        );
      },
    },
    {
      key: "pending",
      label: "Pending",
      type: "currency",
      align: "right",
      width: 100,
      minWidth: 92,
      sortValue: (r) => money2(r.pending),
      render: (r) => (r.pending != null ? <span className={cn("tabular-nums", r.pending > 0 && "text-danger-ink")}>{rupees(r.pending)}</span> : <span className="text-ink-muted">—</span>),
    },
    { key: "daysLeft", label: "Days left", type: "number", align: "right", width: 95, minWidth: 88, sortValue: (r) => money2(r.daysLeft), render: (r) => <span className="tabular-nums">{r.daysLeft ?? "—"}</span> },
    {
      key: "statusLabel",
      label: "Status",
      width: 95,
      minWidth: 88,
      render: (r) => {
        const st = dayStatusOf(r);
        return <Badge tone={st.tone}>{st.label}</Badge>;
      },
    },
  ];
}

function DayOrdersDialog({ inspect, onClose, summary, month }) {
  const [loaded, setLoaded] = useState(null);
  const open = Boolean(inspect);
  const requestKey = inspect ? `${summary.agent.id}|${inspect.kind}|${inspect.row.date}|${month}` : "";
  const state = loaded?.key === requestKey ? loaded : { loading: true, error: "", lines: [] };

  useEffect(() => {
    if (!inspect) return;
    let live = true;
    const isAchieved = inspect.kind === "achieved";
    const req = isAchieved
      ? salesTargetDetailsAction({ agentId: summary.agent.id, type: "orders", scope: "month", month })
      : salesTargetDetailsAction({ agentId: summary.agent.id, type: "delivered", date: inspect.row.date, month });
    req.then((r) => {
      if (!live) return;
      if (!r?.ok) return setLoaded({ key: requestKey, loading: false, error: r?.message || "Could not load order details.", lines: [] });
      const allLines = r.data?.lines ?? [];
      const filtered = isAchieved ? allLines.filter((l) => l.placedOn === inspect.row.date) : allLines;
      setLoaded({ key: requestKey, loading: false, error: "", lines: filtered });
    });
    return () => {
      live = false;
    };
  }, [inspect, requestKey, summary.agent.id, month]);

  if (!open) return null;
  const { row, kind } = inspect;
  const isAchieved = kind === "achieved";
  const sources = isAchieved ? row.sources : row.delivered;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={`${row.day} · ${isAchieved ? "Achieved (Orders Placed)" : "Delivery after discount amt"}`}
      description={`${summary.agent.name} · Date: ${row.date} · Total: ${rupees(isAchieved ? row.achievedAmount : row.deliveredAmount)}`}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2 text-xs">
          <div>
            <span className="font-semibold text-ink">Date:</span> {row.day} ({row.date})
            {sources?.manualOrders > 0 && <span className="ml-3 text-ink-muted">Manual: {rupees(sources.manual)} ({sources.manualOrders})</span>}
            {sources?.bulkOrders > 0 && <span className="ml-3 text-ink-muted">Bulk: {rupees(sources.bulk)} ({sources.bulkOrders})</span>}
            {isAchieved && sources?.lost > 0 && <span className="ml-3 text-danger-ink">Not counted: {rupees(sources.lost)} ({sources.lostOrders})</span>}
          </div>
          {!isAchieved && (
            <span className="text-ink-muted">Showing only orders delivered on {row.day} ({row.date}).</span>
          )}
        </div>

        {state.loading ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : state.error ? (
          <ErrorState title="Could not load order details" description={state.error} className="py-6" />
        ) : !state.lines.length ? (
          <EmptyState
            title={isAchieved ? "No orders placed on this date" : "No orders delivered on this date"}
            description={isAchieved ? `No orders were found for ${row.day}.` : `No delivered orders were found for ${row.day}.`}
            className="py-6"
          />
        ) : (
          <Table>
            <thead className="bg-surface-muted">
              <tr>
                <th className={th}>Order</th>
                <th className={th}>Product</th>
                <th className={th}>Order Date</th>
                <th className={th}>Status</th>
                <th className={cn(th, "text-right")}>Order Total</th>
                <th className={cn(th, "text-right")}>{isAchieved ? "Not Counted" : "Delivery after discount amt"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {state.lines.map((l) => (
                <tr key={l.key} className={cn(l.lost + l.refunded > 0 && !l.net && "bg-danger-bg/40")}>
                  <td className={td}>
                    <div className="flex flex-col items-start gap-1">
                      <OrderLink line={l} />
                      <Badge tone={l.source === "B2B" ? "info" : "neutral"}>{l.source === "B2B" ? "Bulk order" : "Manual order"}</Badge>
                    </div>
                  </td>
                  <td className={cn(td, "max-w-44 break-words")}>{l.product || "—"}{l.qty ? ` × ${l.qty}` : ""}</td>
                  <td className={cn(td, "whitespace-nowrap")}>{dayLabel(l.placedOn)}</td>
                  <td className={cn(td, "max-w-36")}>
                    <OrderStatus line={l} />
                  </td>
                  <td className={cn(td, "text-right")}>{rupees(l.eligible)}</td>
                  <td className={cn(td, "text-right font-semibold", isAchieved && l.lost + l.refunded > 0 ? "text-danger-ink" : "text-success-ink")}>
                    {isAchieved
                      ? l.lost + l.refunded > 0
                        ? rupees(l.lost + l.refunded)
                        : "—"
                      : rupees(l.delivered ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </Dialog>
  );
}

function DailyView({ data: raw, summary }) {
  const data = { ...raw, rows: raw?.rows ?? [], offDaySales: raw?.offDaySales ?? [] };
  const isCurrent = data.month === summary.month;
  const isSuperAdmin = Boolean(summary?.permissions?.canViewDelivery);
  const [inspect, setInspect] = useState(null);
  const columns = buildDailyColumns((row, kind) => setInspect({ row, kind }), isSuperAdmin);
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
{" "}= <strong>{rupees(summary.todayTarget)}</strong>
          </p>
        ) : null}
      </div>
      <p className="text-xs text-ink-muted">
        Achieved is the Total (as in Manage Orders) of the orders the agent placed that day; Delivered (for reference only) is what was delivered that day. Each day&apos;s target is the monthly target (daily target × working days) still open, shared equally over the working days left (today included). A missed amount is added to the following days; extra sales are taken off them equally, below the daily target too. The last working day takes the exact remainder. Closed days keep their target.
      </p>
      {!data.rows.length ? (
        <EmptyState title="No working days" description="This month has no working days for this agent." className="py-8" />
      ) : (
        <>
          <MobileCards
            className="md:hidden"
            rows={dailyRows(data.rows)}
            rowKey="date"
            rowClassName={(r) => (r.status === "OPEN" ? "bg-brand-50/40" : undefined)}
            lead={(r) => columns[0].render(r)}
            badge={(r) => columns[columns.length - 1].render(r)}
            // Achieved (orders placed) first, across the card; then remaining columns two by two
            tiles={columns.slice(1, -1).map((c) => ({ key: c.key, label: c.label, render: c.render, wide: c.key === "achievedAmount" }))}
          />
          <div className="hidden md:block">
            <Table>
              <thead className="bg-surface-muted">
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className={cn(th, c.align === "right" && "text-right")}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {dailyRows(data.rows).map((r) => (
                  <tr key={r.date} className={cn(r.status === "OPEN" && "bg-brand-50/40")}>
                    {columns.map((c) => (
                      <td key={c.key} className={cn(td, c.align === "right" && "text-right")}>
                        {c.render(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}
      {data.offDaySales?.length > 0 && (
        <p className="text-xs text-ink-muted">
          Also sold on days off (counted toward the month): {data.offDaySales.map((s) => `${dayLabel(s.date)} ${rupees(s.amount)}`).join(", ")}
        </p>
      )}
      <DayOrdersDialog inspect={inspect} onClose={() => setInspect(null)} summary={summary} month={data.month} />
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

const monthResult = (m) => (
  <Badge tone={m.outcome === "ACHIEVED" ? "success" : m.outcome === "UNACHIEVED" ? "danger" : "info"}>{m.outcome === "OPEN" ? "Open" : m.outcome === "ACHIEVED" ? "Achieved" : "Not achieved"}</Badge>
);

function AdjustmentsView({ data: raw }) {
  const data = { months: raw?.months ?? [], calendar: raw?.calendar ?? [], audit: raw?.audit ?? [] };
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-ink">Monthly history</h3>
        {!data.months.length ? (
          <EmptyState title="No months yet" className="py-6" />
        ) : (
          <>
          <MobileCards
            className="md:hidden"
            rows={data.months}
            rowKey="month"
            lead={(m) => monthLabel(m.month)}
            badge={monthResult}
            tiles={[
              { key: "base", label: "Daily base", render: (m) => (m.source === "OVERRIDE" ? <>{rupees(m.baseDaily)}<span className="block text-micro font-normal text-ink-muted">set for agent</span></> : rupees(m.baseDaily)) },
              { key: "days", label: "Working days", render: (m) => m.workingDays },
              { key: "target", label: "Target", render: (m) => rupees(m.monthlyTarget) },
              {
                key: "sales",
                label: "Sales",
                render: (m) =>
                  m.finalDelivered != null ? rupees(m.finalDelivered) : m.salesSoFar != null ? <>{rupees(m.salesSoFar)}<span className="block text-micro font-normal text-ink-muted">so far</span></> : "In progress",
              },
              {
                key: "short",
                label: "Shortfall",
                render: (m) => {
                  const v = m.shortfall ?? m.pendingSoFar;
                  if (v == null) return "—";
                  return <span className={v > 0 ? "text-danger-ink" : undefined}>{rupees(v)}{m.shortfall == null && <span className="block text-micro font-normal text-ink-muted">still to sell</span>}</span>;
                },
              },
            ]}
          />
          <div className="hidden md:block">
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
                  <td className={cn(td, "text-right")}>
                    {m.finalDelivered != null ? (
                      rupees(m.finalDelivered)
                    ) : m.salesSoFar != null ? (
                      <>
                        {rupees(m.salesSoFar)}
                        <span className="block text-micro text-ink-muted">so far (in progress)</span>
                      </>
                    ) : (
                      "In progress"
                    )}
                  </td>
                  <td className={cn(td, "text-right", (m.shortfall ?? m.pendingSoFar) > 0 && "text-danger-ink")}>
                    {m.shortfall != null ? (
                      rupees(m.shortfall)
                    ) : m.pendingSoFar != null ? (
                      <>
                        {rupees(m.pendingSoFar)}
                        <span className="block text-micro text-ink-muted">still to sell</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={td}>
                    <Badge tone={m.outcome === "ACHIEVED" ? "success" : m.outcome === "UNACHIEVED" ? "danger" : "info"}>{m.outcome === "OPEN" ? "Open" : m.outcome === "ACHIEVED" ? "Achieved" : "Not achieved"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          </div>
          </>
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
