"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/*
 * "Where returns come from": RTO rate by product, state and payment mode. Phones: one list at a time
 * behind a Products / States / Payment switch. Tablet / desktop: the lists side by side (or stacked when
 * the card is narrow). groups = [{ id, title, rows: [{ key, label, rto, closed, ratePct, tone }] }].
 */

const TONE = {
  danger: { pill: "bg-danger-bg text-danger-ink", bar: "bg-danger" },
  warning: { pill: "bg-warning-bg text-warning-ink", bar: "bg-warning-ink" },
  success: { pill: "bg-success-bg text-success-ink", bar: "bg-success-ink" },
};

function Row({ r }) {
  const tone = TONE[r.tone] ?? TONE.warning;
  return (
    <li className="min-w-0 py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink" title={r.label}>
            {r.label}
          </p>
          <p className="text-xs text-ink-muted tabular">
            {r.rto} of {r.closed} returned
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-bold tabular", tone.pill)}>{r.ratePct}%</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-bg">
        <div className={cn("h-full rounded-full opacity-80", tone.bar)} style={{ width: `${Math.max(2, Math.min(100, r.ratePct))}%` }} />
      </div>
    </li>
  );
}

export function RtoSourcesList({ groups, wide = false }) {
  const shown = groups.filter((g) => g.rows.length);
  const [active, setActive] = useState(shown[0]?.id);
  if (!shown.length) return null;
  return (
    <div className="min-w-0">
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-neutral-bg p-1 md:hidden" role="tablist" aria-label="Group by">
        {shown.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={active === g.id}
            onClick={() => setActive(g.id)}
            className={cn("rounded-md py-1.5 text-sm font-semibold transition", active === g.id ? "bg-surface text-brand-700 shadow-sm" : "text-ink-soft")}
          >
            {g.title}
          </button>
        ))}
      </div>
      <div className={cn("grid grid-cols-1 gap-6", wide && "md:grid-cols-3")}>
        {shown.map((g) => (
          <section key={g.id} className={cn("min-w-0", active !== g.id && "hidden md:block")}>
            <h3 className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-ink-muted md:block">{g.title}</h3>
            <ul className="divide-y divide-line/70">
              {g.rows.map((r) => (
                <Row key={r.key} r={r} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
