"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Activity, CalendarClock, ChevronRight, RotateCw, UserRound, UsersRound } from "lucide-react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Select } from "@/components/ui/form";
import { crmActivityAction } from "@/lib/actions/admin/crm-sheet";
import { cn } from "@/lib/utils";
import { FollowUp, StatusBadge, TYPE, dayLabel, timeLabel, todayIst } from "@/components/admin/crm/lead-timeline";
import { CrmLeadPanel } from "@/components/admin/crm/crm-lead-panel";

/*
 * Right side of the CRM lead sheet: the team's live activity (API GET /admin/crm/activity). Which agent contacted
 * which customer, when, the lead's status now, the call outcome and the last discussion, newest first, as a vertical
 * timeline grouped by day. Starts on the page's date (the global top-bar date) or today; type or pick a date to look
 * back. Everyone with CRM access sees the whole team. Only what agents did is listed (no automatic entries). Reloads
 * every minute while the tab is open. Clicking a customer (here, or a lead in the sheet) shows that lead's own timeline
 * in this panel (crm-lead-panel.jsx), with Back to return to the team.
 */

const REFRESH_MS = 60_000;

function AgentChip({ a, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition",
        active ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line bg-surface text-ink-soft hover:border-brand-200",
      )}
    >
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-600/10 text-micro font-semibold text-brand-700">
        {(a.agent || "?").slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{a.agent}</span>
        <span className="block text-ink-muted tabular">
          {a.customers} customer{a.customers === 1 ? "" : "s"} · {a.calls} call{a.calls === 1 ? "" : "s"} · {a.discussions} note{a.discussions === 1 ? "" : "s"}
          {a.edits > 0 && ` · ${a.edits} edit${a.edits === 1 ? "" : "s"}`}
          {a.created > 0 && ` · ${a.created} new`}
        </span>
      </span>
      <span className="shrink-0 text-micro text-ink-muted tabular">{timeLabel(a.lastAt) || dayLabel(a.lastAt?.slice(0, 10))}</span>
    </button>
  );
}

function FeedEntry({ e, onOpen }) {
  const t = TYPE[e.type] ?? TYPE.status;
  const Icon = t.icon;
  return (
    <li className="relative pb-3 pl-9 last:pb-0">
      <span className={cn("absolute top-0 left-0 grid size-6 place-items-center rounded-full", t.dot)} aria-hidden>
        <Icon className="size-3" />
      </span>
      <div className="rounded-lg border border-line bg-surface px-3 py-2">
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-ink-soft">
            <UserRound className="size-3" aria-hidden />
            {e.agent}
          </span>
          <span>{{ call: "called", discussion: "updated the discussion with", edit: "edited", created: "created the lead" }[e.type] ?? "changed the status of"}</span>
          {timeLabel(e.at) && <span className="ml-auto tabular">{timeLabel(e.at)}</span>}
        </p>
        <button type="button" onClick={() => onOpen(e.leadId)} className="group mt-0.5 flex w-full items-center gap-1 text-left" title="Show this lead's timeline">
          <span className="truncate text-sm font-semibold text-ink group-hover:text-brand-700">{e.customer}</span>
          <span className="shrink-0 text-micro text-ink-muted">{e.leadCode}</span>
          <ChevronRight className="ml-auto size-3.5 shrink-0 text-ink-muted group-hover:text-brand-700" aria-hidden />
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {e.type === "status" ? (
            <>
              <span className="text-xs text-ink-muted">Status →</span>
              <StatusBadge status={e.status} />
            </>
          ) : (
            <>
              {e.reason && <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-xs font-medium text-ink-soft">{e.reason}</span>}
              <StatusBadge status={e.leadStatus} />
            </>
          )}
          {e.durationSec > 0 && <span className="text-xs text-ink-muted">{Math.round(e.durationSec / 60) || 1} min</span>}
        </div>
        {e.note && (
          <p className={cn("mt-1.5 text-sm break-words whitespace-pre-line", e.type === "call" || e.type === "discussion" ? "text-ink-soft" : "text-ink-muted")}>
            {(e.type === "call" || e.type === "discussion") && <span className="font-medium text-ink">Discussion: </span>}
            {e.note}
          </p>
        )}
        {e.nextFollowUp && <div className="mt-1.5"><FollowUp date={e.nextFollowUp} /></div>}
        {e.assignedAgent && e.assignedAgent !== e.agent && <p className="mt-1 text-micro text-ink-muted">Assigned to {e.assignedAgent}</p>}
      </div>
    </li>
  );
}

// × on the date box: no date filter, the newest activity of any day (the API takes the latest 150 in the window)
const ALL_FROM = "2020-01-01";

/** from / to: the page's dates (global date), "YYYY-MM-DD"; empty means today. */
export function CrmActivityFeed({ from = "", to = "", canOrder = false, className }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [range, setRange] = useState(() => ({ from: from || todayIst(), to: to || from || todayIst() }));
  const [agentId, setAgentId] = useState("");
  const [showStatus, setShowStatus] = useState(true);
  const [state, setState] = useState({ loading: true, data: null, error: "", at: "" });
  const [agentList, setAgentList] = useState([]);
  // the lead shown in the panel (?lead=<id>): a lead clicked in the sheet or in this feed
  const leadId = /^\d+$/.test(searchParams.get("lead") ?? "") ? searchParams.get("lead") : "";

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const res = await crmActivityAction({ from: range.from || ALL_FROM, to: range.to || todayIst(), agentId });
    if (!res?.ok) {
      setState((s) => ({ ...s, loading: false, error: res?.message || "Could not load the activity." }));
      return;
    }
    setState({ loading: false, data: res.data, error: "", at: new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) });
    // keep every agent seen, so filtering by one agent does not empty the list
    if (!agentId) setAgentList(res.data.agents ?? []);
  }, [range.from, range.to, agentId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  const setParam = (key, value, push) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, String(value));
    else next.delete(key);
    const qs = next.toString();
    window.history[push ? "pushState" : "replaceState"](null, "", `${pathname}${qs ? `?${qs}` : ""}`);
  };
  const openLead = (id) => setParam("lead", id, true);
  const closeLead = () => setParam("lead", "", false);
  const openProfile = (id) => setParam("profile", id, true);

  const entries = useMemo(() => (state.data?.entries ?? []).filter((e) => showStatus || e.type !== "status"), [state.data, showStatus]);
  const days = [];
  for (const e of entries) {
    const date = e.at.slice(0, 10);
    const last = days.at(-1);
    if (last && last.date === date) last.items.push(e);
    else days.push({ date, items: [e] });
  }
  const today = todayIst();
  const live = !range.to || range.to >= today;
  const agents = agentList.length ? agentList : (state.data?.agents ?? []);
  const contacts = (state.data?.entries ?? []).filter((e) => e.type === "call").length;

  const shell = cn("flex min-h-0 flex-col rounded-xl border border-line bg-surface-muted/40 xl:sticky xl:top-4 xl:max-h-[calc(100vh-6rem)]", className);
  if (leadId) {
    // wide screens: in the right column; narrower ones: a drawer from the right, over the sheet
    return (
      <>
        <button type="button" aria-label="Close lead timeline" onClick={closeLead} className="fixed inset-0 z-40 bg-black/30 xl:hidden" />
        <aside
          className={cn(
            "flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface xl:sticky xl:top-4 xl:max-h-[calc(100vh-6rem)]",
            "max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-50 max-xl:w-[26rem] max-xl:max-w-full max-xl:rounded-none max-xl:shadow-2xl",
            className,
          )}
          aria-label="Lead timeline"
        >
          <CrmLeadPanel key={leadId} leadId={leadId} onBack={closeLead} onOpenProfile={openProfile} canOrder={canOrder} />
        </aside>
      </>
    );
  }

  return (
    <aside className={shell} aria-label="Team activity timeline">
      <div className="space-y-2 border-b border-line p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Activity className="size-4 text-brand-600" aria-hidden />
            Team activity
            {live && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-1.5 py-0.5 text-micro font-semibold text-success-ink">
                <span className="size-1.5 animate-pulse rounded-full bg-success-ink" aria-hidden />
                Live
              </span>
            )}
          </h2>
          <button type="button" onClick={load} disabled={state.loading} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-60" aria-label="Reload activity">
            <RotateCw className={cn("size-3.5", state.loading && "animate-spin")} aria-hidden />
            {state.at}
          </button>
        </div>
        <DateRangePicker
          size="sm"
          label="Activity date"
          placeholder="All dates · type a date"
          from={range.from}
          to={range.to}
          onChange={({ from: f, to: t }) => setRange({ from: f || "", to: t || f || "" })}
        />
        <div className="flex items-center gap-2">
          <Select
            aria-label="Agent"
            className="min-w-0 flex-1"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            placeholder="All agents"
            options={agents.filter((a) => a.agentId).map((a) => ({ value: String(a.agentId), label: a.agent }))}
          />
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-ink-muted">
            <input type="checkbox" checked={showStatus} onChange={(e) => setShowStatus(e.target.checked)} className="size-3.5 accent-brand-600" />
            Status
          </label>
        </div>
        {state.data && (
          <p className="text-xs text-ink-muted tabular">
            {agents.length} agent{agents.length === 1 ? "" : "s"} · {contacts} call{contacts === 1 ? "" : "s"} · {new Set((state.data.entries ?? []).map((e) => e.leadId)).size} customers
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {state.error && <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-ink">{state.error}</p>}

        {agents.length > 0 && (
          <section className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-micro font-semibold tracking-wide text-ink-muted uppercase">
              <UsersRound className="size-3" aria-hidden />
              Agents
            </p>
            {agents.slice(0, 8).map((a) => {
              const id = a.agentId ? String(a.agentId) : "";
              return <AgentChip key={a.agentId ?? a.agent} a={a} active={id !== "" && id === agentId} onClick={() => id && setAgentId(id === agentId ? "" : id)} />;
            })}
          </section>
        )}

        {!state.data && state.loading ? (
          <p className="py-6 text-center text-sm text-ink-muted">Loading activity…</p>
        ) : !days.length ? (
          <div className="rounded-lg border border-dashed border-line-strong bg-surface px-3 py-6 text-center text-sm text-ink-muted">
            No activity {!range.from ? "yet" : range.from === range.to ? (range.from === today ? "today yet" : `on ${dayLabel(range.from)}`) : "on these dates"}.
            <span className="mt-1 block text-xs">Type another date above to look back.</span>
          </div>
        ) : (
          <ol className="space-y-4">
            {days.map((d) => (
              <li key={d.date}>
                <p className="mb-2 flex items-center gap-1.5 text-micro font-semibold tracking-wide text-ink-muted uppercase">
                  <CalendarClock className="size-3" aria-hidden />
                  {d.date === today ? "Today" : dayLabel(d.date)}
                  <span className="font-normal normal-case">· {d.items.length}</span>
                </p>
                <ol className="relative before:absolute before:top-1 before:bottom-1 before:left-3 before:w-px before:bg-line">
                  {d.items.map((e) => <FeedEntry key={e.id} e={e} onOpen={openLead} />)}
                </ol>
              </li>
            ))}
          </ol>
        )}
        {state.data?.truncated && <p className="text-center text-xs text-ink-muted">Showing the latest 150. Pick a shorter date range to see more.</p>}
      </div>
    </aside>
  );
}
