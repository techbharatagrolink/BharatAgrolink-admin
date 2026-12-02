"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Pause, Play, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

const PRESETS = [
  { days: 1, label: "Today" },
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
];

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Date filter for the Behaviour Analytics screens. `range` is what the API used ({ from, to, days }); a preset or a
 * custom range puts ?from&to in the URL (other query values, e.g. the segment filter, are kept), and every tab
 * carries it along.
 */
export function AnalyticsRange({ range }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [custom, setCustom] = useState(false);
  const [value, setValue] = useState({ from: range?.from ?? "", to: range?.to ?? "" });
  const [error, setError] = useState("");

  const go = (from, to) => {
    const q = new URLSearchParams(params.toString());
    q.set("from", from);
    q.set("to", to);
    router.push(`${pathname}?${q.toString()}`);
  };

  function preset(days) {
    setCustom(false);
    setError("");
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - (days - 1));
    go(ymd(start), ymd(end));
  }

  function apply() {
    if (!value.from || !value.to) return setError("Choose both dates.");
    if (value.from > value.to) return setError("The start date must be on or before the end date.");
    setError("");
    go(value.from, value.to);
  }

  /** Clear filters: drop the dates and every other filter of this screen (channel, segment, search…): the default view. */
  function clear() {
    setCustom(false);
    setError("");
    setValue({ from: "", to: "" });
    router.push(pathname);
  }
  const filtered = custom || params.size > 0;

  const activeDays = !custom && range?.to === ymd(new Date()) ? range?.days : null;

  return (
    <div className="flex flex-col items-end gap-1 print:hidden">
      <div className="ba-btn-row flex flex-wrap items-center justify-end gap-2">
        {PRESETS.map((p) => (
          <Button key={p.days} size="sm" variant={activeDays === p.days ? "primary" : "outline"} onClick={() => preset(p.days)} aria-pressed={activeDays === p.days}>
            {p.label}
          </Button>
        ))}
        <Button size="sm" variant={custom || (range && activeDays == null) ? "primary" : "outline"} onClick={() => setCustom(true)}>
          <CalendarDays className="size-4" aria-hidden />
          Custom
        </Button>
        {filtered && (
          <Button size="sm" variant="ghost" onClick={clear} title="Remove the date range and all filters (back to the last 30 days)">
            <X className="size-4" aria-hidden />
            Clear filters
          </Button>
        )}
      </div>
      {custom && (
        <div className="ba-btn-row flex flex-wrap items-center justify-end gap-2">
          <Input type="date" aria-label="From date" value={value.from} max={value.to || undefined} onChange={(e) => setValue((v) => ({ ...v, from: e.target.value }))} className="h-8 w-auto" />
          <span className="text-sm text-ink-muted">to</span>
          <Input type="date" aria-label="To date" value={value.to} min={value.from || undefined} max={ymd(new Date())} onChange={(e) => setValue((v) => ({ ...v, to: e.target.value }))} className="h-8 w-auto" />
          <Button size="sm" variant="primary" onClick={apply}>
            Apply
          </Button>
        </div>
      )}
      {error && (
        <p className="text-xs text-danger-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * A drop-down that filters a screen by one URL value (e.g. ?channel=paid_social), keeping the other values (dates).
 * `options`: [{ value, label }]; the first option ("All …") has value "".
 */
export function UrlSelect({ name, label, options, value }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const change = (e) => {
    const q = new URLSearchParams(params.toString());
    if (e.target.value) q.set(name, e.target.value);
    else q.delete(name);
    startTransition(() => router.push(`${pathname}?${q.toString()}`, { scroll: false }));
  };
  return (
    <label className="flex w-full min-w-0 flex-col gap-1 text-xs font-medium text-ink-soft sm:w-auto sm:flex-row sm:items-center sm:gap-2">
      <span className="shrink-0">{label}</span>
      <select
        value={value ?? ""}
        onChange={change}
        disabled={pending}
        className="h-9 w-full min-w-0 rounded-md border border-line bg-surface px-2 text-sm text-ink focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 focus:outline-none sm:w-auto sm:min-w-64"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }) : "—");

/**
 * Keeps a dashboard live: re-renders the page (fresh data from the API) every `every` seconds while the tab is in
 * view, and at once when the admin comes back to the tab. `renderedAt` is when the server built the data shown.
 */
export function LiveRefresh({ renderedAt, every = 30 }) {
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (paused) return undefined;
    const refresh = () => {
      if (document.visibilityState === "visible") startTransition(() => router.refresh());
    };
    const timer = setInterval(refresh, every * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [paused, every, router]);

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted print:hidden" aria-live="polite">
      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium", paused ? "bg-neutral-bg text-neutral-ink" : "bg-success-bg text-success-ink")}>
        <span className={cn("size-1.5 rounded-full", paused ? "bg-ink-muted" : "animate-pulse bg-success-ink")} aria-hidden />
        {paused ? "Paused" : "Live"}
      </span>
      <span>
        Last updated {timeOf(renderedAt)}
        {paused ? " · Auto-refresh paused" : ` · Auto-refresh every ${every} s`}
      </span>
      <button type="button" onClick={() => startTransition(() => router.refresh())} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-ink-soft hover:bg-surface-muted hover:text-ink" disabled={pending}>
        <RefreshCw className={cn("size-3.5", pending && "animate-spin")} aria-hidden />
        Refresh now
      </button>
      <button type="button" onClick={() => setPaused((p) => !p)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-ink-soft hover:bg-surface-muted hover:text-ink" aria-pressed={paused}>
        {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
        {paused ? "Resume" : "Pause"}
      </button>
    </div>
  );
}
