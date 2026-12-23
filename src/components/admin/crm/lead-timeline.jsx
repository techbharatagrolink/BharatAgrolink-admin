"use client";

import { useMemo, useState } from "react";
import { CalendarClock, History, MessageSquareText, Pencil, PhoneCall, PlusCircle, RefreshCw, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { cn } from "@/lib/utils";

/*
 * Vertical discussion timeline of a CRM customer (API lead-timeline.js), newest first: which agent talked to the
 * customer, when, the reason (call status) and what was discussed. Each saved discussion is its own entry, so a
 * newer discussion shows its updated note at its own time. It starts on all dates; type or pick a date to see
 * what was discussed then. `bare` drops its own frame and scroll (when it sits inside a scrolling panel).
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayLabel = (ymd) => {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${y}`;
};
export const timeLabel = (at) => {
  const hm = String(at ?? "").slice(11, 16);
  if (!hm || hm === "00:00" || hm === "23:59") return "";
  const [h, mi] = hm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(mi).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const todayIst = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);

export const TYPE = {
  call: { icon: PhoneCall, dot: "bg-brand-600 text-white", label: "Call" },
  discussion: { icon: MessageSquareText, dot: "bg-success-ink text-white", label: "Discussion" },
  status: { icon: RefreshCw, dot: "bg-neutral-bg text-ink-soft ring-1 ring-line", label: "Status" },
  edit: { icon: Pencil, dot: "bg-warning-bg text-warning-ink ring-1 ring-warning-ink/30", label: "Edited" },
  created: { icon: PlusCircle, dot: "bg-info-bg text-info-ink ring-1 ring-info-ink/30", label: "Created" },
};

/** Lead status colours, as on the Edit lead pop-up. */
export const STATUS_TONE = { New: "info", Called: "neutral", Interested: "brand", "Follow Up": "warning", Converted: "success", "Not Interested": "danger" };
export function StatusBadge({ status }) {
  if (!status) return null;
  return <Badge tone={STATUS_TONE[status] ?? "neutral"} dot>{status}</Badge>;
}

export function FollowUp({ date }) {
  if (!date) return null;
  const t = todayIst();
  return (
    <Badge tone={date < t ? "danger" : date === t ? "warning" : "info"}>
      {date < t ? "Follow-up overdue" : date === t ? "Follow-up today" : "Follow-up"} · {dayLabel(date)}
    </Badge>
  );
}

function Entry({ e, latest }) {
  const t = TYPE[e.type] ?? TYPE.status;
  const Icon = t.icon;
  const minor = e.type === "status" || e.type === "created";
  return (
    <li className="relative pb-4 pl-9 last:pb-0">
      <span className={cn("absolute top-0 left-0 grid size-6 place-items-center rounded-full", t.dot)} aria-hidden>
        <Icon className="size-3" />
      </span>
      <div className={cn("rounded-lg border px-3 py-2", latest ? "border-brand-600/40 bg-brand-50/70" : minor ? "border-transparent px-0 py-0.5" : "border-line bg-surface")}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("text-sm font-semibold", minor ? "text-ink-soft" : "text-ink")}>{e.type === "call" ? e.reason || "Call" : e.type === "status" ? "Status changed" : e.type === "created" && e.agent ? `Lead created by ${e.agent}` : e.title}</span>
          {e.type === "status" && e.title.startsWith("Status: ") && <StatusBadge status={e.title.slice(8)} />}
          {latest && <Badge tone="brand">Latest</Badge>}
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-ink-muted">
          {e.agent ? (
            <span className="inline-flex items-center gap-1 font-medium text-ink-soft">
              <UserRound className="size-3" aria-hidden />
              {e.agent}
            </span>
          ) : e.assignedAgent ? (
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-3" aria-hidden />
              Agent: {e.assignedAgent}
            </span>
          ) : null}
          {timeLabel(e.at) && <span>{timeLabel(e.at)}</span>}
          {e.durationSec > 0 && <span>{Math.round(e.durationSec / 60) || 1} min</span>}
        </p>
        {e.note && <p className={cn("mt-1.5 text-sm break-words whitespace-pre-line", minor ? "text-ink-muted" : "text-ink-soft")}>{e.note}</p>}
        {e.nextFollowUp && <div className="mt-1.5"><FollowUp date={e.nextFollowUp} /></div>}
      </div>
    </li>
  );
}

/** entries: API timeline (newest first). */
export function LeadTimeline({ entries = [], className, bare = false }) {
  // all dates to start with, so a customer's whole history shows; type a date to narrow it
  const [range, setRange] = useState({ from: "", to: "" });
  const [showSystem, setShowSystem] = useState(true);

  const shown = useMemo(
    () =>
      entries.filter((e) => {
        if (!showSystem && (e.type === "status" || e.type === "created")) return false;
        if (range.from && e.date < range.from) return false;
        if (range.to && e.date > range.to) return false;
        return true;
      }),
    [entries, range, showSystem],
  );
  const talks = entries.filter((e) => e.type === "call" || e.type === "discussion");
  const agents = [...new Set(talks.map((e) => e.agent).filter(Boolean))];
  const days = [];
  for (const e of shown) {
    const last = days.at(-1);
    if (last && last.date === e.date) last.items.push(e);
    else days.push({ date: e.date, items: [e] });
  }
  const latestId = talks[0]?.id;

  return (
    <aside className={cn("flex min-h-0 flex-col", !bare && "rounded-xl border border-line bg-surface-muted/40", className)} aria-label="Discussion timeline">
      <div className="space-y-2 border-b border-line p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <History className="size-4 text-brand-600" aria-hidden />
            Discussion timeline
          </h3>
          <span className="text-xs text-ink-muted tabular">{talks.length} discussion{talks.length === 1 ? "" : "s"}</span>
        </div>
        {agents.length > 0 && <p className="truncate text-xs text-ink-muted" title={agents.join(", ")}>Talked with: {agents.join(", ")}</p>}
        <DateRangePicker size="sm" label="Timeline date" placeholder="All dates · type a date" from={range.from} to={range.to} onChange={({ from, to }) => setRange({ from: from || "", to: to || "" })} />
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <input type="checkbox" checked={showSystem} onChange={(e) => setShowSystem(e.target.checked)} className="size-3.5 accent-brand-600" />
          Show status changes
        </label>
      </div>
      <div className={cn("p-3", !bare && "min-h-0 flex-1 overflow-y-auto")}>
        {!days.length ? (
          <div className="rounded-lg border border-dashed border-line-strong bg-surface px-3 py-6 text-center text-sm text-ink-muted">
            {entries.length ? (range.from ? `No discussion on ${range.from === range.to ? dayLabel(range.from) : "these dates"}.` : "No discussions yet.") : "No discussions yet. Save a discussion note to start the timeline."}
            {range.from && entries.length > 0 && (
              <button type="button" onClick={() => setRange({ from: "", to: "" })} className="mt-2 block w-full text-brand-700 hover:underline">Show all dates</button>
            )}
          </div>
        ) : (
          <ol className="space-y-4">
            {days.map((d) => (
              <li key={d.date}>
                <p className="mb-2 flex items-center gap-1.5 text-micro font-semibold tracking-wide text-ink-muted uppercase">
                  <CalendarClock className="size-3" aria-hidden />
                  {d.date === todayIst() ? "Today" : dayLabel(d.date)}
                </p>
                <ol className="relative before:absolute before:top-1 before:bottom-1 before:left-3 before:w-px before:bg-line">
                  {d.items.map((e) => <Entry key={e.id} e={e} latest={e.id === latestId} />)}
                </ol>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}
