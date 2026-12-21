"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { ChevronDown, RefreshCw, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/page";
import { ErrorState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { salesTargetSummaryAction } from "@/lib/actions/admin/sales-targets";
import { SyncAisensyButton } from "@/components/admin/crm/lead-sheet-bar";
import { TargetDetailModal } from "./target-detail-modal";
import { TargetConfigDialog } from "./target-config-dialog";
import { STATUS_PROGRESS_TONE, TONE_BORDER, dayLabel, monthLabel, rupees } from "./target-format";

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

export function SalesTargetPanel({ initial, canSync = false }) {
  const [result, setResult] = useState(initial);
  const [agentId, setAgentId] = useState(initial?.ok ? initial.data?.agent?.id ?? "" : "");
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

  const load = useCallback(async (id) => {
    setLoading(true);
    const next = await salesTargetSummaryAction(id);
    setLoading(false);
    if (next.ok) {
      setResult(next);
      setRefreshError("");
    } else {
      // keep the last good figures on screen and say they could not be refreshed
      setResult((prev) => (prev?.ok ? prev : next));
      setRefreshError(next.message || "Could not refresh the targets.");
    }
  }, []);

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
    load(id);
  };

  const open = (type, scope = "month") => setView({ type, scope });

  return (
    <section className="mb-4 min-w-0 rounded-xl border border-line bg-surface shadow-sm" aria-label="Sales targets">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface-muted px-3 py-2.5 sm:px-4">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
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
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {agents.length > 0 && (
            <label className="flex min-w-0 items-center gap-2 text-xs text-ink-muted max-sm:w-full">
              <span className="shrink-0">Agent</span>
              <Select
                className="min-w-44 max-sm:flex-1"
                value={agentId}
                onChange={pickAgent}
                aria-label="Show the targets of agent"
                options={agents.map((a) => ({ value: a.id, label: `${a.name} · ${a.roleLabel}` }))}
              />
            </label>
          )}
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
            <div id={bodyId} className="grid grid-cols-2 gap-2 p-3 max-[360px]:grid-cols-1 sm:grid-cols-3 sm:px-4 lg:grid-cols-5">
              <KpiCard label="Monthly target" value={rupees(t.monthlyTarget)} note={`${rupees(t.baseDaily)} × ${t.workingDays} days`} tone="brand" onClick={() => open("adjustments")} />
              <KpiCard label="Sales (orders placed)" value={rupees(t.deliveredMonth)} note={t.salesBySource?.bulk ? `Manual ${rupees(t.salesBySource.manual)} · Bulk ${rupees(t.salesBySource.bulk)}` : "Manual orders, net of cancellations & refunds"} tone="success" onClick={() => open("orders")} />
              <KpiCard label="Orders placed" value={t.deliveredOrders} note="This month" tone="success" onClick={() => open("orders")} />
              <KpiCard label="Monthly pending" value={rupees(t.monthlyPending)} note={t.monthlyPending > 0 ? "Still to sell" : "Target met"} tone={t.monthlyPending > 0 ? "danger" : "success"} onClick={() => open("daily")} />
              <KpiCard label="Achievement" value={`${t.achievementPct}%`} note={t.status.label} tone={t.status.tone} onClick={() => open("daily")} />
              <KpiCard
                label="Today's target"
                value={t.isWorkingDay ? rupees(t.todayTarget) : "Day off"}
                note={t.isWorkingDay ? (t.todayCarry > 0 ? `${rupees(t.todayRemainingBefore)} ÷ ${t.todayDaysLeft} days` : "Base target") : t.nextDay ? `Next: ${dayLabel(t.nextDay.date)}` : "No working days left"}
                tone="brand"
                onClick={() => open("daily")}
              />
              <KpiCard label="Today's sales" value={rupees(t.todayDelivered)} note={`${t.todayOrders} order${t.todayOrders === 1 ? "" : "s"}`} tone={t.isWorkingDay && t.todayDelivered >= t.todayTarget ? "success" : t.todayDelivered > 0 ? "warning" : "neutral"} onClick={() => open("orders", "today")} />
              <KpiCard label="Today's pending" value={rupees(t.todayPending)} note={t.todayPending > 0 ? "Shared over later days if missed" : t.isWorkingDay ? "Today's target met" : "Not a working day"} tone={t.todayPending > 0 ? "danger" : "success"} onClick={() => open("daily")} />
              <KpiCard label="Working days left" value={t.workingDaysLeft} note={`of ${t.workingDays} this month`} tone="neutral" onClick={() => open("daily")} />
              <KpiCard
                label="Next day target"
                value={t.nextDay ? rupees(t.nextDay.target) : "—"}
                note={t.nextDay ? `${dayLabel(t.nextDay.date)}${t.nextDay.carry > 0 ? ` · +${rupees(t.nextDay.carry)} carried` : ""}` : "Month ends today"}
                tone={t.nextDay?.carry > 0 ? "warning" : "neutral"}
                onClick={() => open("daily")}
              />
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

function KpiCard({ label, value, note, tone = "neutral", onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value}. Open details`}
      className={cn(
        "flex min-w-0 flex-col rounded-lg border border-l-4 border-line bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:outline-none",
        TONE_BORDER[tone],
      )}
    >
      <span className="truncate text-micro font-semibold tracking-wide text-ink-muted uppercase">{label}</span>
      <span className="mt-0.5 truncate text-lg font-semibold text-ink tabular-nums">{value}</span>
      {note && <span className="mt-0.5 truncate text-micro text-ink-muted">{note}</span>}
    </button>
  );
}
