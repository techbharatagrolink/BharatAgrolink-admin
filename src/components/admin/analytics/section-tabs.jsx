"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Sections of a Behaviour Analytics screen as tabs that switch without reloading (arrow keys too). Scrolls sideways
 * on a narrow phone. `tabs` = [{ key, label, count?, content }] (content drawn on the server); `initial` = the key
 * to open first (e.g. the Preview tab when a preview was searched).
 */
export function SectionTabs({ tabs, initial, className }) {
  const list = tabs.filter(Boolean);
  const [active, setActive] = useState(list.some((t) => t.key === initial) ? initial : list[0]?.key);
  if (!list.length) return null;
  const current = list.find((t) => t.key === active) ?? list[0];
  const move = (e, i) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length];
    setActive(next.key);
    document.getElementById(`section-tab-${next.key}`)?.focus();
  };
  return (
    <div className={cn("mt-4", className)}>
      <div className="-mx-1 overflow-x-auto px-1 pb-1 scrollbar-thin">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-line bg-surface-muted p-1 sm:min-w-0" role="tablist" aria-label="Sections">
          {list.map((t, i) => {
            const on = t.key === current.key;
            return (
              <button
                key={t.key}
                id={`section-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`section-panel-${t.key}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(t.key)}
                onKeyDown={(e) => move(e, i)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  on ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:bg-surface/60 hover:text-ink",
                )}
              >
                {t.label}
                {t.count != null && <span className={cn("rounded-full px-1.5 text-[11px] tabular", on ? "bg-brand-50 text-brand-700" : "bg-surface text-ink-soft")}>{t.count}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div id={`section-panel-${current.key}`} role="tabpanel" aria-labelledby={`section-tab-${current.key}`} className="mt-3">
        {current.content}
      </div>
    </div>
  );
}
