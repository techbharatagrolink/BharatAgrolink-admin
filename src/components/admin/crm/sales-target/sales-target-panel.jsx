"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { ChevronDown, Filter, RefreshCw, Settings2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { DateRangePicker, defaultDatePresets } from "@/components/ui/date-range-picker";
import { ProgressBar } from "@/components/ui/page";
import { ErrorState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { salesTargetSummaryAction } from "@/lib/actions/admin/sales-targets";
import { SyncAisensyButton } from "@/components/admin/crm/lead-sheet-bar";
import { TargetDetailModal } from "./target-detail-modal";
import { TargetConfigDialog } from "./target-config-dialog";
import { STATUS_PROGRESS_TONE, TONE_BORDER, dayLabel, monthLabel, rupees } from "./target-format";
import { useQueryState } from "@/components/data-table/use-query-state";
import { targetFilterKey, targetFiltersOf } from "./target-filters";

/*
 * CRM Lead Sheet > sales targets (CRM_Lead_Sheet_Sales_Target_Implementation.pdf). Compact KPI cards above the
 * lead filters and table; no separate page. Every card opens its detail pop-up over the sheet. Figures come from
 * GET /admin/crm/sales-targets/summary; a failed load shows an error, never ₹0.
 */

const COLLAPSE_KEY = "ba_sales_target_collapsed";
const REFRESH_MS = 2 * 60_000;

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export function SalesTargetPanel({ initial, canSync = false, filters = {} }) {
  const [result, setResult] = useState(initial);
  const [agentId, setAgentId] = useState(initial?.ok ? initial.data?.agent?.id ?? "" : "");
  // an agent chosen in the panel's own picker: kept when the sheet's date filter changes; a new "Assigned to" wins
  const [pickedId, setPickedId] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [view, setView] = useState(null);
  const [configOpen, setConfigOpen] = useState(false);
  const bodyId = useId();

  // remembered per browser; read after mount so the server and first client render match
  useEffect(() => {
    if (readCollapsed()) setCollapsed(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };

  const { from = "", to = "", agentName = "" } = filters;
  const filterKey = targetFilterKey(filters);

  // The sheet's filters live in the URL. A change re-renders the page on the server, which sends new figures
  // (initial) for the new filters; the panel stays on screen meanwhile and takes them when they arrive.
  const [seen, setSeen] = useState({ initial, filterKey });
  if (initial !== seen.initial) {
    const filtersChanged = filterKey !== seen.filterKey;
    setSeen({ initial, filterKey });
    const sheetAgentWins = filtersChanged && Boolean(agentName);
    if (sheetAgentWins || !pickedId) {
      if (sheetAgentWins) setPickedId("");
      if (initial?.ok) {
        setResult(initial);
        setAgentId(initial.data?.agent?.id ?? "");
        setRefreshError("");
      } else if (initial) {
        setResult((prev) => (prev?.ok ? prev : initial));
        setRefreshError(initial.message || "Could not refresh the targets.");
      }
    }
  }

  // what the URL asks for right now (a filter click shows here at once, before the server answers)
  const { get, setParams } = useQueryState();
  const asked = targetFilterKey(targetFiltersOf(get));
  const clearDate = () => setParams({ range: "", from: "", to: "" });
  const clearAgent = () => setParams({ assignedTo: "" });
  const presets = defaultDatePresets().filter((p) => !["ytd", "prev-year"].includes(p.value));

  const load = useCallback(async (id) => {
    setLoading(true);
    const next = await salesTargetSummaryAction(id, { from, to, agentName });
    setLoading(false);
    if (next.ok) {
      setResult(next);
      setRefreshError("");
    } else {
      // keep the last good figures on screen and say they could not be refreshed
      setResult((prev) => (prev?.ok ? prev : next));
      setRefreshError(next.message || "Could not refresh the targets.");
    }
  }, [from, to, agentName]);

  // an agent picked in the panel follows the new date filter too (the server answered for the default agent)
  useEffect(() => {
    if (pickedId) load(pickedId); // eslint-disable-line react-hooks/set-state-in-effect
  }, [filterKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const updating = loading || asked !== filterKey;

  // live figures: reload every 2 minutes while the tab is visible
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load(agentId);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [agentId, load]);

  if (!result) return null;

  if (!result.ok) {
    if (result.status === 401) return null;
    return (
      <section className="mb-4 rounded-xl border border-line bg-surface shadow-sm" aria-label="Sales targets">
        <ErrorState title="Sales targets could not be loaded" description={result.message} onRetry={() => load(agentId)} className="py-6" />
      </section>
    );
  }

  const t = result.data;
  const agents = t.agents ?? [];
  if (!t.eligible && !agents.length) return null;

  const pickAgent = (event) => {
    const id = event.target.value;
    setAgentId(id);
    setPickedId(id);
    load(id);
  };
  // the sheet's "Assigned to" as the server last read it (a panel-picked agent is loaded without it)
  const af = initial?.ok ? initial.data?.agentFilter ?? null : null;
  const dateFiltered = Boolean(from || to);
  // back to the defaults: this month, and the agent the page opens on
  const clearAll = () => {
    if (pickedId) {
      setPickedId("");
      if (!dateFiltered && !af) load("");
    }
    if (dateFiltered || af) setParams({ range: "", from: "", to: "", assignedTo: "" });
  };

  const open = (type, scope = "month") => setView({ type, scope });

  return (
    <section className="mb-4 min-w-0 rounded-xl border border-line bg-surface shadow-sm" aria-label="Sales targets" aria-busy={updating}>
      <div className="border-b border-line bg-surface-muted">
        {/* row 1: whose targets these are, and the panel's actions */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-3 pt-2.5 sm:px-4">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
              <span className="truncate" data-pii>{t.agent?.name ?? "Sales targets"}</span>
              {t.eligible && <span className="font-normal text-ink-muted">· {t.agent.roleLabel} · {monthLabel(t.month)}</span>}
              {t.eligible && (
                <Badge tone={t.status.tone} dot>
                  {t.status.label}
                </Badge>
              )}
            </h2>
            {t.eligible && (
              <p className="mt-0.5 text-xs text-ink-muted">
                {rupees(t.baseDaily)} a working day × {t.workingDays} working days{t.targetSource === "OVERRIDE" ? " (set for this agent)" : ""}
                {t.lastSyncedAt ? ` · updated ${new Date(t.lastSyncedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => load(agentId)} loading={loading} aria-label="Refresh sales targets">
              {!loading && <RefreshCw className="size-4" aria-hidden />}
              <span className="max-sm:sr-only">Refresh</span>
            </Button>
            {t.permissions?.canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setConfigOpen(true)}>
                <Settings2 className="size-4" aria-hidden /> Targets
              </Button>
            )}
            {canSync && <SyncAisensyButton />}
            <Button size="sm" variant="ghost" onClick={toggle} aria-expanded={!collapsed} aria-controls={bodyId} aria-label={collapsed ? "Show target cards" : "Hide target cards"}>
              <ChevronDown className={cn("size-4 transition-transform", collapsed && "-rotate-90")} aria-hidden />
              {collapsed ? "Show" : "Hide"}
            </Button>
          </div>
        </div>

        {/* row 2: filters, each with a label saying what it changes */}
        <div role="group" aria-label="Sales target filters" className="flex flex-wrap items-end gap-x-3 gap-y-2 px-3 pt-2 pb-2.5 sm:px-4">
          <span className="inline-flex items-center gap-1 self-center text-xs font-medium text-ink-muted max-sm:w-full">
            <Filter className="size-3.5" aria-hidden /> Filters
          </span>
          {agents.length > 0 && (
            <label className="flex min-w-0 flex-col gap-1 text-micro font-medium text-ink-muted max-sm:w-full">
              Agent
              <Select
                className="min-w-52 max-sm:w-full"
                value={agentId}
                onChange={pickAgent}
                aria-label="Show the targets of agent"
                options={agents.map((a) => ({ value: a.id, label: `${a.name} · ${a.roleLabel}` }))}
              />
            </label>
          )}
          <div className="flex min-w-0 flex-col gap-1 text-micro font-medium text-ink-muted max-sm:w-full">
            <span id={`${bodyId}-dates`}>Order activity dates</span>
            <DateRangePicker
              label="Order activity dates"
              placeholder="This month so far"
              className="w-full sm:w-60"
              size="sm"
              from={from}
              to={to}
              presets={presets}
              onChange={({ from: f, to: tt, preset }) => {
                if (!f && !tt) return clearDate();
                setParams({ range: presets.some((p) => p.value === preset) ? preset : "custom", from: f, to: tt });
              }}
            />
          </div>
          <div className="flex min-h-9 flex-wrap items-center gap-1.5 self-end text-xs">
            {af && (
              <Chip onClear={clearAgent} clearLabel="Clear the Assigned to filter" tone={af.matched ? "brand" : "warning"}>
                {af.matched ? (
                  <>
                    Assigned to <span data-pii>{af.name}</span>
                    {pickedId && t.agent?.name !== af.name ? <> · panel showing <span data-pii>{t.agent?.name}</span></> : null}
                  </>
                ) : (
                  <>
                    <span data-pii>{af.name}</span> has no sales target · showing <span data-pii>{t.agent?.name}</span>
                  </>
                )}
              </Chip>
            )}
            {(dateFiltered || af || pickedId) && (
              <button type="button" onClick={clearAll} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-brand-700 hover:bg-brand-50">
                <X className="size-3.5" aria-hidden /> Clear filters
              </button>
            )}
            {updating && <span className="text-ink-muted" role="status">Updating…</span>}
          </div>
        </div>
        <p className="px-3 pb-2 text-micro text-ink-muted sm:px-4">
          The cards at the top are always this month and today. The dates change the Order activity section and the lead list below.
        </p>
      </div>

      {t.eligible ? (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pt-3 sm:px-4">
            <ProgressBar value={t.progressPct} tone={STATUS_PROGRESS_TONE[t.status.tone]} className="min-w-32 flex-1" label={`Monthly progress ${t.achievementPct}%`} />
            <span className="text-xs text-ink-muted tabular-nums">
              Monthly progress <strong className="text-ink">{t.achievementPct}%</strong> · expected by today {rupees(t.expectedToDate)}
            </span>
          </div>
          {refreshError && <p className="px-3 pt-2 text-xs text-warning-ink sm:px-4" role="status">Showing the last figures: {refreshError}</p>}
          {t.syncError && <p className="px-3 pt-2 text-xs text-warning-ink sm:px-4" role="status">Orders could not be synced just now; figures may be a few minutes old.</p>}
          {!collapsed && (
            <div id={bodyId} className={cn("space-y-3 p-3 transition-opacity sm:px-4", updating && "opacity-60")}>
              {/* main: the spec's layout (3 x 3), month and today */}
              <section aria-label="Sales target" className="grid grid-cols-2 gap-2 max-[360px]:grid-cols-1 sm:grid-cols-3">
                <KpiCard label="Monthly target" value={rupees(t.monthlyTarget)} note={`${rupees(t.baseDaily)} × ${t.workingDays} days`} tone="brand" onClick={() => open("adjustments")} />
                <KpiCard
                  label="Sales (orders placed)"
                  value={rupees(t.deliveredMonth)}
                  note={t.salesBySource?.bulk ? `Manual ${rupees(t.salesBySource.manual)} · Bulk ${rupees(t.salesBySource.bulk)}` : "This month, net of cancellations & refunds"}
                  tone="success"
                  onClick={() => open("orders")}
                />
                <KpiCard label="Monthly pending" value={rupees(t.monthlyPending)} note={t.monthlyPending > 0 ? "Still to sell this month" : "Target met"} tone={t.monthlyPending > 0 ? "danger" : "success"} onClick={() => open("daily")} />
                <KpiCard
                  label="Today's target"
                  value={t.isWorkingDay ? rupees(t.todayTarget) : "Day off"}
                  note={t.isWorkingDay ? (t.todayCarry > 0 ? `Base ${rupees(t.todayBase)} + ${rupees(t.todayCarry)} carried` : t.todayCarry < 0 ? `Base ${rupees(t.todayBase)} − ${rupees(-t.todayCarry)} (ahead)` : `Base target ${rupees(t.todayBase || t.baseDaily)}`) : t.nextDay ? `Next: ${dayLabel(t.nextDay.date)}` : "No working days left"}
                  tone="brand"
                  onClick={() => open("daily")}
                />
                <KpiCard
                  label="Today's achieved"
                  value={rupees(t.todayDelivered)}
                  note={`${t.todayOrders} order${t.todayOrders === 1 ? "" : "s"} placed today`}
                  tone={t.isWorkingDay && t.todayDelivered >= t.todayTarget ? "success" : t.todayDelivered > 0 ? "warning" : "neutral"}
                  onClick={() => open("orders", "today")}
                />
                <KpiCard label="Today's pending" value={rupees(t.todayPending)} note={t.todayPending > 0 ? "Shared over later days if missed" : t.isWorkingDay ? "Today's target met" : "Not a working day"} tone={t.todayPending > 0 ? "danger" : "success"} onClick={() => open("daily")} />
                <KpiCard label="Achievement" value={`${t.achievementPct}%`} note={`${t.status.label} · of the monthly target`} tone={t.status.tone} onClick={() => open("daily")} />
                <KpiCard label="Working days left" value={t.workingDaysLeft} note={`of ${t.workingDays} this month`} tone="neutral" onClick={() => open("daily")} />
                <KpiCard
                  label="Next day target"
                  value={t.nextDay ? rupees(t.nextDay.target) : "—"}
                  note={
                    t.nextDay
                      ? `${dayLabel(t.nextDay.date)} · ${t.nextDay.carry > 0 ? `+${rupees(t.nextDay.carry)} shortfall shared` : t.nextDay.carry < 0 ? `−${rupees(-t.nextDay.carry)} extra sales shared` : "base target (on track)"}`
                      : "Month ends today"
                  }
                  tone={t.nextDay?.carry > 0 ? "warning" : t.nextDay?.carry < 0 ? "success" : "neutral"}
                  onClick={() => open("daily")}
                />
              </section>
              <OrderActivity t={t} onOpen={open} onClearDate={dateFiltered ? clearDate : null} />
            </div>
          )}
        </>
      ) : (
        <p className="px-4 py-4 text-sm text-ink-muted">{t.agent?.name ? `${t.agent.name} has no sales target.` : "Pick an agent to see their targets."}</p>
      )}

      {t.eligible && <TargetDetailModal view={view} onClose={() => setView(null)} summary={t} />}
      {t.permissions?.canEdit && (
        <TargetConfigDialog
          open={configOpen}
          onClose={() => setConfigOpen(false)}
          summary={t}
          onSaved={() => load(agentId)}
        />
      )}
    </section>
  );
}

/** Range label of the Order activity section: the sheet's date filter, else this month so far. */
const shiftDay = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
const lastOfMonth = (ymd) => {
  const [y, m] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

/** A date range in words: "Today", "Yesterday", "Last 7 days", "November 2026", "This month so far", else the days. */
function smartRange(from, to, today) {
  if (!from || !to) return "";
  if (from === to) return from === today ? "Today" : from === shiftDay(today, -1) ? "Yesterday" : dayLabel(from);
  if (to === today && from === shiftDay(today, -6)) return "Last 7 days";
  if (to === today && from === shiftDay(today, -29)) return "Last 30 days";
  if (from.endsWith("-01") && from.slice(0, 7) === to.slice(0, 7)) {
    if (to === lastOfMonth(from)) return monthLabel(from.slice(0, 7));
    if (to === today) return "This month so far";
  }
  return `${dayLabel(from)} – ${dayLabel(to)}`;
}

function Chip({ children, onClear, clearLabel, tone }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border py-0.5 pr-0.5 pl-2",
        tone === "warning" ? "border-warning-ink/30 bg-warning-bg text-warning-ink" : "border-brand-600/30 bg-brand-50 text-brand-700",
      )}
    >
      <span className="truncate">{children}</span>
      <button type="button" onClick={onClear} aria-label={clearLabel} className="rounded-full p-0.5 hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:outline-none">
        <X className="size-3" aria-hidden />
      </button>
    </span>
  );
}

const count = (n) => (n == null ? "—" : String(n));

/**
 * Second section: what happened to the orders the agent placed, over the lead sheet's date filter (else this month).
 * "—" means the figure could not be read, never a made-up 0.
 */
function OrderActivity({ t, onOpen, onClearDate }) {
  const a = t.activity;
  if (!a) return null;
  const label = smartRange(a.from, a.to, t.today);
  return (
    <section aria-label="Order activity" className="rounded-lg border border-line bg-surface-muted/50 p-2">
      <h3 className="flex flex-wrap items-baseline gap-x-2 px-1 pb-2 text-xs font-semibold text-ink">
        Order activity
        <span className="font-normal text-ink-muted">
          {label}
          {onClearDate ? " · lead sheet date filter" : " · default (no date filter)"}
        </span>
        {onClearDate && (
          <button type="button" onClick={onClearDate} className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-brand-700 hover:bg-brand-50">
            <X className="size-3" aria-hidden /> Show this month
          </button>
        )}
      </h3>
      <div className="grid grid-cols-2 gap-2 max-[360px]:grid-cols-1 sm:grid-cols-4 lg:grid-cols-8">
        <KpiCard compact label="Base target / day" value={rupees(t.baseDaily)} note={t.targetSource === "OVERRIDE" ? "Set for this agent" : t.agent.roleLabel} tone="brand" onClick={() => onOpen("adjustments")} />
        <KpiCard compact label="Orders placed" value={count(a.placed)} note="Manual + bulk" tone="success" onClick={() => onOpen("orders")} />
        <KpiCard
          compact
          label="Placed value"
          value={a.sales == null ? "—" : rupees(a.sales)}
          note={a.salesBySource?.bulk ? `Bulk ${rupees(a.salesBySource.bulk)}` : "Order totals, as Manage Orders"}
          tone="success"
          onClick={() => onOpen("orders")}
        />
        <KpiCard compact label="Delivered orders" value={count(a.delivered)} note="Delivered in the range" tone="success" onClick={() => onOpen("orders")} />
        <KpiCard compact label="Delivered today" value={count(a.deliveredToday)} note="Orders delivered today" tone="success" onClick={() => onOpen("orders", "today")} />
        <KpiCard compact label="Returns" value={count(a.returns)} note="Return requests" tone={a.returns > 0 ? "warning" : "neutral"} onClick={() => onOpen("orders")} />
        <KpiCard compact label="Cancelled" value={count(a.cancelled)} note="Cancelled / rejected" tone={a.cancelled > 0 ? "danger" : "neutral"} onClick={() => onOpen("orders")} />
        <KpiCard compact label="RTO" value={count(a.rto)} note="Returned to origin" tone={a.rto > 0 ? "danger" : "neutral"} onClick={() => onOpen("orders")} />
      </div>
    </section>
  );
}

function KpiCard({ label, value, note, tone = "neutral", onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value}. Open details`}
      className={cn(
        "flex min-w-0 flex-col rounded-lg border border-l-4 border-line bg-surface text-left transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:outline-none",
        compact ? "px-2.5 py-1.5" : "px-3 py-2",
        TONE_BORDER[tone],
      )}
    >
      <span className="truncate text-micro font-semibold tracking-wide text-ink-muted uppercase">{label}</span>
      <span className={cn("mt-0.5 truncate font-semibold text-ink tabular-nums", compact ? "text-base" : "text-lg")}>{value}</span>
      {note && <span className="mt-0.5 truncate text-micro text-ink-muted">{note}</span>}
    </button>
  );
}
