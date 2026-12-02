"use client";

import { useState } from "react";
import { Check, CheckCircle2, Circle, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tabs for the Customer AI Profile: switch sections without reloading. `tabs` = [{ key, label, count?, content }]
 * (content is drawn on the server). Arrow keys move between tabs. Scrolls sideways on a narrow phone.
 */
export function ProfileTabs({ tabs }) {
  const [active, setActive] = useState(tabs[0]?.key);
  if (!tabs.length) return null;
  const current = tabs.find((t) => t.key === active) ?? tabs[0];
  const move = (e, i) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    setActive(next.key);
    document.getElementById(`profile-tab-${next.key}`)?.focus();
  };
  return (
    <div className="mt-4">
      <div className="-mx-1 overflow-x-auto px-1 pb-1 scrollbar-thin">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-line bg-surface-muted p-1 sm:min-w-0" role="tablist" aria-label="Customer profile sections">
          {tabs.map((t, i) => {
            const on = t.key === current.key;
            return (
              <button
                key={t.key}
                id={`profile-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`profile-panel-${t.key}`}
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
      <div id={`profile-panel-${current.key}`} role="tabpanel" aria-labelledby={`profile-tab-${current.key}`} className="mt-3">
        {current.content}
      </div>
    </div>
  );
}

/** A small copy button (mobile number, customer ID). */
export function CopyButton({ value, label = "Copy" }) {
  const [done, setDone] = useState(false);
  if (!value) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(String(value));
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        } catch {
          // clipboard blocked: nothing to do
        }
      }}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-ink-soft hover:bg-surface-muted hover:text-ink"
      title={label}
      aria-label={`${label}: ${value}`}
    >
      {done ? <Check className="size-3.5 text-success-ink" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span className="sr-only sm:not-sr-only">{done ? "Copied" : label}</span>
    </button>
  );
}

/**
 * The suggested actions as a to-do list the agent can tick off while working on this customer (kept until the page
 * is reloaded; it records nothing).
 */
export function ActionChecklist({ title, items, tone = "brand" }) {
  const [done, setDone] = useState([]);
  const toggle = (i) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  return (
    <section className={cn("rounded-xl border p-3 sm:p-4", tone === "ops" ? "border-warning-ink/25 bg-warning-bg/40" : "border-brand-600/20 bg-brand-50/50")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {items.length > 0 && (
          <span className="text-xs text-ink-muted tabular">
            {done.length} of {items.length} done
          </span>
        )}
      </div>
      {items.length ? (
        <ul className="mt-2 space-y-1.5">
          {items.map((a, i) => {
            const on = done.includes(i);
            return (
              <li key={a}>
                <button type="button" onClick={() => toggle(i)} aria-pressed={on} className="flex w-full items-start gap-2 rounded-lg px-1.5 py-1 text-left text-sm hover:bg-surface/70">
                  {on ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden />}
                  <span className={cn("min-w-0", on ? "text-ink-muted line-through" : "text-ink")}>{a}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">Nothing to do right now.</p>
      )}
    </section>
  );
}
