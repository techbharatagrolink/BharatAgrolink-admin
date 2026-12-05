"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpDown, ChevronDown, Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * "Tasks to turn green": KPIs below target, worst first, each with a progress bar (value, target tick,
 * safe-limit tick), how far from green, and a button to the open work that fixes it. Filter chips,
 * sort switch and "show all" run in the browser; rows come ready from GreenPlan (server).
 */

const PAGE = 6;

const TONE = {
  Critical: { bar: "bg-danger", text: "text-danger-ink", label: "Critical" },
  Warning: { bar: "bg-warning-ink", text: "text-warning-ink", label: "Below target" },
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "Critical", label: "Critical" },
  { id: "Warning", label: "Below target" },
  { id: "open", label: "Has open work" },
];

/** 0-100 position on the bar. Lower-is-better KPIs (RTO %) use a scale up to twice the larger of value / limit. */
function scale(r) {
  const max = r.lowerIsBetter ? Math.max(r.actual, r.kri, r.target) * 1.25 || 1 : 100;
  const at = (v) => Math.max(0, Math.min(100, (v / max) * 100));
  return { value: at(r.actual), target: at(r.target), kri: at(r.kri) };
}

function Progress({ r }) {
  const s = scale(r);
  const tone = TONE[r.status] ?? TONE.Warning;
  return (
    <div className="relative mt-2 h-1.5 rounded-full bg-neutral-bg" role="img" aria-label={`${r.actual}% now, target ${r.lowerIsBetter ? "at most" : "at least"} ${r.target}%`}>
      <div className={cn("h-full rounded-full transition-[width] duration-500", tone.bar)} style={{ width: `${Math.max(s.value, 1.5)}%` }} />
      <span className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-ink/70" style={{ left: `calc(${s.target}% - 1px)` }} title={`Target ${r.lowerIsBetter ? "≤" : "≥"} ${r.target}%`} />
    </div>
  );
}

function ActionButton({ a }) {
  if (!a.n) return <span className="text-xs text-ink-muted">Nothing open</span>;
  const cls = "group inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-semibold whitespace-nowrap text-brand-700 hover:underline";
  const body = (
    <>
      <span className="tabular">{formatNumber(a.n)}</span> {a.verb}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </>
  );
  // Same-page anchors (#process, #rto) are plain links so the dashboard tabs can open the right tab.
  return a.href.startsWith("#") ? <a href={a.href} className={cls}>{body}</a> : <Link href={a.href} className={cls}>{body}</Link>;
}

export function GreenPlanList({ rows }) {
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("worst");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);

  const counts = useMemo(
    () => ({ all: rows.length, Critical: rows.filter((r) => r.status === "Critical").length, Warning: rows.filter((r) => r.status === "Warning").length, open: rows.filter((r) => r.action.n > 0).length }),
    [rows],
  );
  const list = useMemo(() => {
    const shown = rows.filter((r) => filter === "all" || (filter === "open" ? r.action.n > 0 : r.status === filter));
    return sort === "open" ? [...shown].sort((a, b) => b.action.n - a.action.n || a.score - b.score) : shown;
  }, [rows, filter, sort]);
  const visible = all ? list : list.slice(0, PAGE);

  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h2 className="inline-flex items-center gap-2 text-section font-semibold text-ink">
            <Target className="size-4 text-brand-700" aria-hidden />
            Tasks to turn green
            <span className="rounded-full bg-danger-bg px-2 text-micro font-semibold tabular text-danger-ink">{rows.length}</span>
          </h2>
          <p data-card-desc className="mt-0.5 text-xs text-ink-muted">Each KPI below target, how far it is from green, and the open work that fixes it. Tap a row for details.</p>
        </div>
        <button
          type="button"
          onClick={() => setSort(sort === "worst" ? "open" : "worst")}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink-soft transition hover:border-line-strong hover:text-ink"
          title="Change the order"
        >
          <ArrowUpDown className="size-3.5" aria-hidden />
          {sort === "worst" ? "Worst first" : "Most open work"}
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5 scrollbar-thin" role="group" aria-label="Filter">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFilter(f.id);
              setAll(false);
            }}
            aria-pressed={filter === f.id}
            disabled={!counts[f.id] && f.id !== "all"}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition disabled:opacity-40",
              filter === f.id ? "border-brand-600 bg-brand-600 text-white" : "border-line text-ink-soft hover:border-brand-600 hover:text-brand-700",
            )}
          >
            {f.label}
            <span className={cn("tabular", filter === f.id ? "text-white/80" : "text-ink-muted")}>{counts[f.id]}</span>
          </button>
        ))}
      </div>

      {visible.length ? (
        <ul className="divide-y divide-line">
          {visible.map((r) => {
            const tone = TONE[r.status] ?? TONE.Warning;
            const expanded = open === r.code;
            return (
              <li key={r.code} className="transition-colors hover:bg-surface-muted/60">
                <div className="grid gap-x-6 gap-y-1.5 px-4 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] md:items-center md:py-3.5">
                  <button type="button" onClick={() => setOpen(expanded ? null : r.code)} aria-expanded={expanded} className="min-w-0 text-left">
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={cn("size-2 shrink-0 rounded-full", tone.bar)} aria-hidden />
                        <span className="truncate text-[15px] font-semibold text-ink">{r.name}</span>
                      </span>
                      <span className={cn("shrink-0 text-lg font-bold leading-none tabular", tone.text)}>{r.actual}%</span>
                    </span>
                    <span className="hidden md:block">
                      <Progress r={r} />
                    </span>
                  </button>
                  <div className="flex items-center justify-between gap-3 pl-4 md:hidden">
                    <span className="truncate text-xs text-ink-muted">
                      {tone.label} · target {r.lowerIsBetter ? "≤" : "≥"} {r.target}%
                    </span>
                    {r.action.n ? <ActionButton a={r.action} /> : null}
                  </div>
                  <div className={cn("min-w-0 text-xs", expanded ? "pl-4 md:pl-0" : "hidden md:block")}>
                    <p className="text-sm text-ink-soft">{r.action.text}</p>
                    <p className="mt-0.5 text-ink-muted">
                      <span className="hidden md:inline">{tone.label} · target {r.lowerIsBetter ? "≤" : "≥"} {r.target}% · </span>
                      {r.gap}
                      {r.lowSample ? " · small sample" : ""}
                      {expanded ? ` · safe limit ${r.lowerIsBetter ? "≤" : "≥"} ${r.kri}%` : ""}
                    </p>
                  </div>
                  <div className="hidden md:flex md:justify-end">
                    <ActionButton a={r.action} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-ink-muted">No tasks match this filter.</p>
      )}

      {list.length > PAGE ? (
        <button type="button" onClick={() => setAll(!all)} className="flex w-full items-center justify-center gap-1 border-t border-line px-4 py-2.5 text-small font-medium text-brand-700 transition hover:bg-brand-50">
          {all ? "Show less" : `Show all ${list.length}`}
          <ChevronDown className={cn("size-4 transition-transform", all && "rotate-180")} aria-hidden />
        </button>
      ) : null}
    </Card>
  );
}
