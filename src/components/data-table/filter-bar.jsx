"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarRange, Check, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { useQueryState } from "./use-query-state";

const DATE_PRESETS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "mtd", label: "Month to date" },
  { value: "prev-month", label: "Previous month" },
  { value: "cycle-1", label: "Payout cycle 1–15" },
  { value: "cycle-2", label: "Payout cycle 16–end" },
  { value: "custom", label: "Custom range" },
];

function iso(d) {
  const local = new Date(d.getTime() + 5.5 * 3600000);
  return local.toISOString().slice(0, 10);
}

export function presetRange(preset, now = new Date()) {
  const today = new Date(now);
  const day = 86400000;
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  switch (preset) {
    case "today":
      return { from: iso(today), to: iso(today) };
    case "yesterday":
      return { from: iso(new Date(today - day)), to: iso(new Date(today - day)) };
    case "7d":
      return { from: iso(new Date(today - 7 * day)), to: iso(today) };
    case "30d":
      return { from: iso(new Date(today - 30 * day)), to: iso(today) };
    case "mtd":
      return { from: `${y}-${String(m + 1).padStart(2, "0")}-01`, to: iso(today) };
    case "prev-month": {
      const start = new Date(Date.UTC(y, m - 1, 1));
      const end = new Date(Date.UTC(y, m, 0));
      return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
    }
    case "cycle-1":
      return { from: `${y}-${String(m + 1).padStart(2, "0")}-01`, to: `${y}-${String(m + 1).padStart(2, "0")}-15` };
    case "cycle-2": {
      const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      return { from: `${y}-${String(m + 1).padStart(2, "0")}-16`, to: `${y}-${String(m + 1).padStart(2, "0")}-${last}` };
    }
    default:
      return null;
  }
}

export function SearchInput({ placeholder = "Search…", className }) {
  const { get, setParams } = useQueryState();
  const urlValue = get("q");
  const [value, setValue] = useState(urlValue);
  const [lastUrl, setLastUrl] = useState(urlValue);
  // What this box last put in the URL. When the URL catches up with it, the box keeps what was typed since
  // (copying the URL back wiped the half-typed rest of a number); any other URL change (Clear filters, back
  // button, a link) still fills the box.
  const [sent, setSent] = useState(urlValue);
  if (lastUrl !== urlValue) {
    setLastUrl(urlValue);
    if (urlValue !== sent) {
      setValue(urlValue);
      setSent(urlValue);
    }
  }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onChange = (next) => {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSent(next.trim());
      setParams({ q: next.trim() });
    }, 800);
  };
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-9 w-full rounded-lg border border-line-strong bg-surface pr-8 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink" aria-label="Clear search">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function DateRangeFilter({ label = "Date" }) {
  const { get, setParams } = useQueryState();
  const preset = get("range") || (get("from") || get("to") ? "custom" : "");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="relative w-full lg:w-auto">
        <CalendarRange className="pointer-events-none absolute top-1/2 left-2.5 z-10 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <Select
          aria-label={`${label} range`}
          className="w-full lg:w-44 [&_select]:pl-8 [&>button]:pl-8"
          value={preset}
          placeholder={`${label}: all time`}
          options={DATE_PRESETS}
          onChange={(e) => {
            const value = e.target.value;
            if (!value) return setParams({ range: "", from: "", to: "" });
            if (value === "custom") return setParams({ range: "custom" });
            const r = presetRange(value);
            setParams({ range: value, from: r.from, to: r.to });
          }}
        />
      </div>
      {preset === "custom" && (
        <div className="flex items-center gap-1.5">
          <input type="date" aria-label="From date" value={get("from")} onChange={(e) => setParams({ from: e.target.value })} className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink" />
          <span className="text-xs text-ink-muted">to</span>
          <input type="date" aria-label="To date" value={get("to")} min={get("from") || undefined} onChange={(e) => setParams({ to: e.target.value })} className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink" />
        </div>
      )}
    </div>
  );
}

export function TextFilter({ name, label }) {
  const { get, setParams } = useQueryState();
  const urlValue = get(name) || "";
  const [value, setValue] = useState(urlValue);
  const [lastUrl, setLastUrl] = useState(urlValue);
  if (lastUrl !== urlValue) {
    setLastUrl(urlValue);
    setValue(urlValue);
  }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onChange = (next) => {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setParams({ [name]: next.trim() }), 800);
  };
  return (
    <div className="relative min-w-0 w-full sm:w-44">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${label}…`}
        aria-label={label}
        className="h-9 w-full rounded-lg border border-line-strong bg-surface pr-8 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink" aria-label={`Clear ${label}`}>
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function SelectFilter({ name, label, options, className = "w-full lg:w-44" }) {
  const { get, setParams } = useQueryState();
  return (
    <Select
      aria-label={label}
      className={className}
      value={get(name)}
      placeholder={`${label}: all`}
      options={options}
      onChange={(e) => setParams({ [name]: e.target.value })}
    />
  );
}

/** Several values of one field at once; the URL keeps them "|"-separated (the API matches any of them). */
export function MultiSelectFilter({ name, label, options }) {
  const { get, setParams } = useQueryState();
  const selected = (get(name) || "").split("|").filter(Boolean);
  const items = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const toggle = (value) => {
    const next = selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value];
    setParams({ [name]: next.join("|") });
  };
  const text = !selected.length
    ? `${label}: all`
    : selected.length === 1
      ? `${label}: ${items.find((i) => i.value === selected[0])?.label ?? selected[0]}`
      : `${label}: ${selected.length} selected`;
  return (
    <Popover
      align="left"
      label={label}
      sheetOnPhone
      className="w-full lg:w-52"
      trigger={({ toggle: open, props }) => (
        <button
          type="button"
          onClick={open}
          {...props}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-line-strong bg-surface px-3 text-left text-sm",
            selected.length ? "text-ink" : "text-ink-muted",
          )}
        >
          <span className="truncate">{text}</span>
          <ChevronDown className="size-4 shrink-0 text-ink-muted" aria-hidden />
        </button>
      )}
    >
      <div className="max-h-80 overflow-y-auto p-1.5" role="group" aria-label={label}>
        {items.map((item) => {
          const on = selected.includes(item.value);
          return (
            <button
              key={item.value}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(item.value)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-neutral-bg"
            >
              <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong")}>
                {on && <Check className="size-3" aria-hidden />}
              </span>
              {item.label}
            </button>
          );
        })}
      </div>
      {selected.length > 0 && (
        <div className="border-t border-line p-1.5">
          <button type="button" data-close onClick={() => setParams({ [name]: "" })} className="w-full rounded-lg px-2 py-1.5 text-left text-small font-medium text-ink-muted hover:bg-neutral-bg hover:text-ink">
            Clear {label.toLowerCase()}
          </button>
        </div>
      )}
    </Popover>
  );
}

/** "Clear filters": resets every URL filter except the tab; hidden while nothing is filtered. */
export function ClearFiltersButton({ className }) {
  const { searchParams, setParams } = useQueryState();
  const active = [...searchParams.keys()].some((k) => !["page", "pageSize", "sort", "tab"].includes(k));
  if (!active) return null;
  return (
    <button
      type="button"
      onClick={() => {
        const reset = {};
        for (const k of searchParams.keys()) if (!["tab"].includes(k)) reset[k] = "";
        setParams(reset);
      }}
      className={cn("inline-flex h-9 items-center gap-1 self-start rounded-lg px-2.5 text-small font-medium text-ink-muted hover:bg-neutral-bg hover:text-ink lg:self-auto", className)}
    >
      <X className="size-3.5" aria-hidden /> Clear filters
    </button>
  );
}

/** Reusable filter row: search, selects and date range, all synced to the URL. hideClear leaves "Clear filters" to the caller. */
export function FilterBar({ search, filters = [], dateRange, children, className, hideClear = false }) {
  const { searchParams } = useQueryState();
  const hasFilters = filters.length > 0 || Boolean(dateRange);
  const activeCount =
    filters.filter((f) => searchParams.get(f.key)).length + (dateRange && (searchParams.get("range") || searchParams.get("from") || searchParams.get("to")) ? 1 : 0);
  // Phones: filters fold behind a "Filters" button (open by default when one is already applied).
  const [toggled, setToggled] = useState(null);
  // Only worth folding when there is a search box to sit beside, or more than two filters.
  const collapsible = Boolean(search) || filters.length + (dateRange ? 1 : 0) > 2;
  const open = !collapsible || (toggled ?? activeCount > 0);
  const panelId = useId();
  return (
    <div className={cn("flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center", className)}>
      {(search || (hasFilters && collapsible)) && (
        <div className="flex min-w-0 gap-2 lg:contents">
          {search && <SearchInput placeholder={typeof search === "object" && search ? search.placeholder : search} className="flex-1 lg:w-72 lg:flex-none" />}
          {hasFilters && collapsible && (
            <button
              type="button"
              onClick={() => setToggled(!open)}
              aria-expanded={open}
              aria-controls={panelId}
              className={cn(
                "relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-small font-medium transition-colors sm:hidden",
                // Beside a search box it shrinks to an icon on narrow phones; on its own it fills the row with its label.
                search ? "max-[419px]:w-9 max-[419px]:justify-center max-[419px]:px-0" : "w-full justify-center",
                open ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line-strong bg-surface text-ink hover:bg-surface-muted",
              )}
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              {/* Narrow phones: icon only (count badge on the corner) so the search box keeps its room. */}
              <span className={search ? "max-[419px]:sr-only" : undefined}>Filters</span>
              {activeCount > 0 && <span className={cn("flex size-5 items-center justify-center rounded-full bg-brand-600 text-micro font-semibold text-brand-fg", search && "max-[419px]:absolute max-[419px]:-top-1.5 max-[419px]:-right-1.5 max-[419px]:size-4")}>{activeCount}</span>}
            </button>
          )}
        </div>
      )}
      {hasFilters && (
      <div id={panelId} className={cn("grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] lg:flex lg:flex-wrap lg:items-center", open ? "ui-pop" : "max-sm:hidden")}>
        {filters.map((f, index) => (
          // Phones: filters pair up; a leftover one takes the full row (the date filter always does).
          <div key={f.key} className={cn("min-w-0 lg:contents", filters.length % 2 === 1 && index === filters.length - 1 && "max-sm:col-span-2")}>
          {
          f.type === "text" ? (
            <TextFilter key={f.key} name={f.key} label={f.label} />
          ) : f.type === "multi" ? (
            <MultiSelectFilter key={f.key} name={f.key} label={f.label} options={f.options} />
          ) : (
            <SelectFilter key={f.key} name={f.key} label={f.label} options={f.options} />
          )}
          </div>
        ))}
        {dateRange && (
          <div className="min-w-0 max-sm:col-span-2 lg:contents">
            <DateRangeFilter label={typeof dateRange === "string" ? dateRange : "Date"} />
          </div>
        )}
      </div>
      )}
      {children}
      {!hideClear && <ClearFiltersButton />}
    </div>
  );
}
