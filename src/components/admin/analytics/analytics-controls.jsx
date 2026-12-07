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
 * carries it along. Exactly one choice is highlighted at a time: the preset whose dates match the URL, or Custom
 * (open, or any other dates). The custom boxes start from the dates being shown.
 */
export function AnalyticsRange({ range }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlFrom = params.get("from") ?? "";
  const urlTo = params.get("to") ?? "";
  const shownFrom = urlFrom || range?.from || "";
  const shownTo = urlTo || range?.to || "";
  const [custom, setCustom] = useState(false);
  const [value, setValue] = useState({ from: shownFrom, to: shownTo });
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const today = ymd(new Date());

  const go = (from, to) => {
    const q = new URLSearchParams(params.toString());
    q.set("from", from);
    q.set("to", to);
    startTransition(() => router.push(`${pathname}?${q.toString()}`, { scroll: false }));
  };

  const presetRange = (days) => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - (days - 1));
    return { from: ymd(start), to: ymd(end) };
  };

  function preset(days) {
    const r = presetRange(days);
    setCustom(false);
    setError("");
    setValue(r);
    go(r.from, r.to);
  }

  function openCustom() {
    if (custom) return setCustom(false);
    // The dates last applied with Custom (kept even after Clear filters); otherwise the dates on screen.
    const last = readLastCustom();
    setValue(last ?? { from: shownFrom || presetRange(30).from, to: shownTo || today });
    setError("");
    setCustom(true);
  }

  function apply(e) {
    e?.preventDefault();
    if (!value.from || !value.to) return setError("Choose both dates.");
    if (value.from > value.to) return setError("The start date must be on or before the end date.");
    if (value.to > today) return setError("The end date can't be in the future.");
    setError("");
    setCustom(false);
    saveLastCustom(value);
    go(value.from, value.to);
  }

  /** Clear filters: drop the dates and every other filter of this screen (channel, segment, search…): the default view. */
  function clear() {
    setCustom(false);
    setError("");
    setValue({ from: "", to: "" });
    startTransition(() => router.push(pathname, { scroll: false }));
  }
  const filtered = custom || params.size > 0;

  // The preset whose dates are the ones shown (no dates in the URL = the default, last 30 days).
  const matched = custom ? null : PRESETS.find((p) => {
    const r = presetRange(p.days);
    return urlFrom || urlTo ? r.from === urlFrom && r.to === urlTo : p.days === 30;
  })?.days ?? null;
  const customOn = custom || (matched == null && Boolean(urlFrom || urlTo));

  return (
    <div className={cn("flex flex-col items-stretch gap-2 transition-opacity sm:items-end print:hidden", pending && "opacity-60")}>
      <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end [&>button]:w-full [&>button]:whitespace-nowrap sm:[&>button]:w-auto">
        {PRESETS.map((p) => (
          <Button key={p.days} size="sm" variant={matched === p.days ? "primary" : "outline"} onClick={() => preset(p.days)} aria-pressed={matched === p.days}>
            {p.label}
          </Button>
        ))}
        <Button size="sm" variant={customOn ? "primary" : "outline"} onClick={openCustom} aria-pressed={customOn} aria-expanded={custom} className={cn(customOn && !custom && urlFrom && urlTo && "col-span-2 min-[420px]:col-span-1")}>
          <CalendarDays className="size-4" aria-hidden />
          {customOn && !custom && urlFrom && urlTo ? `${fmt(urlFrom)} – ${fmt(urlTo)}` : "Custom"}
        </Button>
        {filtered && (
          <Button size="sm" variant="ghost" onClick={clear} title="Remove the date range and all filters (back to the last 30 days)">
            <X className="size-4" aria-hidden />
            Clear filters
          </Button>
        )}
      </div>
      {custom && (
        <form onSubmit={apply} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-line bg-surface p-2 shadow-[var(--shadow-card)] sm:flex sm:flex-wrap sm:justify-end">
          <label className="flex min-w-0 flex-col gap-0.5 text-xs font-medium text-ink-muted">
            From
            <Input type="date" value={value.from} max={value.to || today} onChange={(e) => setValue((v) => ({ ...v, from: e.target.value }))} className="h-9 w-full sm:w-40" required />
          </label>
          <label className="flex min-w-0 flex-col gap-0.5 text-xs font-medium text-ink-muted">
            To
            <Input type="date" value={value.to} min={value.from || undefined} max={today} onChange={(e) => setValue((v) => ({ ...v, to: e.target.value }))} className="h-9 w-full sm:w-40" required />
          </label>
          <div className="col-span-2 grid grid-cols-2 gap-2 sm:flex">
            <Button type="button" size="sm" variant="outline" className="h-9 w-full whitespace-nowrap sm:w-auto" onClick={() => setCustom(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary" className="h-9 w-full whitespace-nowrap sm:w-auto" disabled={!value.from || !value.to}>
              Apply
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p className="text-xs text-danger-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Last custom range applied, for this browser tab (sessionStorage; ignored when storage is blocked). */
const LAST_KEY = "analytics-last-custom-range";
function readLastCustom() {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(LAST_KEY) ?? "null");
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v.from) && /^\d{4}-\d{2}-\d{2}$/.test(v.to) ? v : null;
  } catch {
    return null;
  }
}
function saveLastCustom(v) {
  try {
    window.sessionStorage.setItem(LAST_KEY, JSON.stringify({ from: v.from, to: v.to }));
  } catch {
    /* storage blocked: Custom then starts from the dates on screen */
  }
}

const FMT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fmt = (d) => FMT.format(new Date(`${d}T00:00:00Z`));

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
