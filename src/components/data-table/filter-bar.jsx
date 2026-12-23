"use client";

import { useEffect, useRef, useState } from "react";
import { useSafeId } from "@/lib/use-safe-id";
import { Check, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/form";
import { Popover } from "@/components/ui/popover";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { useQueryState } from "./use-query-state";
import { MAX_SEARCH, MIN_SEARCH, normalizeSearch, searchHint, searchProblem } from "@/lib/smart-search";
import { moveFocusInList, pointerMoved, useScrollActiveIntoView } from "@/lib/list-keys";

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

/**
 * List search box (the URL's `q`). Smart rules from lib/smart-search: a phone in any format, an ID, or words
 * (all must match). Searches once 2+ characters are typed (Enter searches at once, Esc clears); a text that
 * cannot find anything ("a", "--") is not sent and says why. With `suggest(q)` (a function returning
 * { ok, items: [{ value, label, detail }] }) it lists matching records as you type, or says nothing matched.
 */
export function SearchInput({ placeholder = "Search…", className, suggest }) {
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
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listRef = useRef(null);
  // suggestions for `found.q`; `found.error` when the lookup failed
  const [found, setFound] = useState({ q: "", items: [], error: null });
  const timer = useRef(null);
  const suggestTimer = useRef(null);
  const ask = useRef(0);
  const listId = useSafeId();
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(suggestTimer.current);
    },
    [],
  );

  const text = normalizeSearch(value);
  const problem = searchProblem(text);
  const hint = searchHint(text);
  const canSuggest = Boolean(suggest) && text.length >= MIN_SEARCH && !problem;
  const loading = canSuggest && found.q !== text;
  const items = canSuggest && found.q === text ? found.items : [];

  const apply = (raw) => {
    clearTimeout(timer.current);
    const q = normalizeSearch(raw);
    if (q && searchProblem(q)) return; // nothing useful to search: keep the current results and say why
    setSent(q);
    if (q !== urlValue) setParams({ q });
  };

  const lookUp = (raw) => {
    clearTimeout(suggestTimer.current);
    const q = normalizeSearch(raw);
    if (!suggest || q.length < MIN_SEARCH || searchProblem(q)) return;
    suggestTimer.current = setTimeout(async () => {
      const id = ++ask.current;
      let result;
      try {
        result = await suggest(q);
      } catch {
        result = { ok: false };
      }
      if (id !== ask.current) return; // a newer lookup is on its way
      setFound(result?.ok ? { q, items: result.items ?? [], error: null } : { q, items: [], error: result?.message || "Could not load suggestions." });
    }, 250);
  };

  const onChange = (next) => {
    setValue(next);
    setActive(-1);
    setOpen(true);
    lookUp(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply(next), 500);
  };

  const pick = (item) => {
    setValue(item.value);
    setOpen(false);
    setActive(-1);
    apply(item.value);
  };

  const clear = () => {
    clearTimeout(suggestTimer.current);
    ask.current++;
    setValue("");
    setActive(-1);
    apply("");
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!items.length) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      // -1 is the box itself (Enter then searches what was typed)
      setActive((i) => {
        const next = i + step;
        return next >= items.length ? -1 : next < -1 ? items.length - 1 : next;
      });
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (open && items[active]) pick(items[active]);
      else {
        setOpen(false);
        apply(value);
      }
    } else if (e.key === "Escape") {
      if (open && (items.length || problem || hint)) {
        e.preventDefault();
        setOpen(false);
      } else if (value) {
        e.preventDefault();
        clear();
      }
    }
  };

  // what the panel under the box says
  const message = problem
    ? { tone: "danger", text: problem }
    : found.error && found.q === text && canSuggest
      ? { tone: "danger", text: found.error }
      : canSuggest && !loading && !items.length
        ? { tone: "muted", text: `No matches for “${text}”. Check the spelling, or search a mobile number, ID or another word.` }
        : hint
          ? { tone: "muted", text: hint }
          : null;
  const showPanel = focused && open && text.length > 0 && (Boolean(message) || loading || items.length > 0);
  useScrollActiveIntoView(listRef, active, showPanel);

  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete={suggest ? "list" : "none"}
        aria-activedescendant={showPanel && items[active] ? `${listId}-${active}` : undefined}
        aria-invalid={problem ? true : undefined}
        enterKeyHint="search"
        value={value}
        maxLength={MAX_SEARCH + 20}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setFocused(true);
          setOpen(true);
          if (canSuggest && found.q !== text) lookUp(text);
        }}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        className={cn(
          "h-9 w-full rounded-lg border bg-surface pr-8 pl-9 text-sm text-ink placeholder:text-ink-muted focus:ring-2 focus:outline-none [&::-webkit-search-cancel-button]:hidden",
          problem ? "border-danger focus:border-danger focus:ring-danger/20" : "border-line-strong focus:border-brand-600 focus:ring-brand-600/20",
        )}
      />
      {value && (
        <button type="button" onClick={clear} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink" aria-label="Clear search">
          <X className="size-3.5" />
        </button>
      )}
      {showPanel && (
        <div
          id={listId}
          className="absolute inset-x-0 top-full z-40 mt-1 min-w-[16rem] overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.length > 0 && (
            <ul ref={listRef} role="listbox" aria-label="Suggestions" className="max-h-72 overflow-y-auto py-1">
              {items.map((item, i) => (
                <li
                  key={`${item.value}-${i}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active || undefined}
                  onMouseMove={(e) => pointerMoved(e) && setActive(i)}
                  onClick={() => pick(item)}
                  className={cn("mx-1 flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm", i === active ? "bg-brand-50 text-ink" : "text-ink-soft")}
                >
                  <Search className="size-3.5 shrink-0 text-ink-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{item.label ?? item.value}</span>
                    {item.detail && <span className="block truncate text-xs text-ink-muted">{item.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {loading && !items.length && <p className="px-3 py-2 text-small text-ink-muted">Looking for “{text}”…</p>}
          {message && !(loading && !items.length && message.tone === "muted" && !problem) && (
            <p role={message.tone === "danger" ? "alert" : "status"} className={cn("border-line px-3 py-2 text-small", items.length > 0 && "border-t", message.tone === "danger" ? "text-danger-ink" : "text-ink-muted")}>
              {message.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** List date filter: one box for a day range, a month / span of months, a year / span of years, or a quick pick. */
export function DateRangeFilter({ label = "Date" }) {
  const { get, setParams } = useQueryState();
  const presets = DATE_PRESETS.filter((p) => p.value !== "custom").map((p) => ({ ...p, ...presetRange(p.value) }));
  return (
    <DateRangePicker
      label={`${label} range`}
      placeholder={`${label}: all time`}
      className="w-full lg:w-60"
      from={get("from")}
      to={get("to")}
      presets={presets}
      onChange={({ from, to, preset }) => {
        if (!from && !to) return setParams({ range: "", from: "", to: "" });
        setParams({ range: presets.some((p) => p.value === preset) ? preset : "custom", from, to });
      }}
    />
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
  const value = get(name);
  // An applied filter reads "Status: Out for Delivery" (not just the value) and is outlined, so a list
  // opened from a dashboard card shows at a glance which filter is on.
  const shown = value
    ? options.map((o) => {
        const item = typeof o === "object" ? o : { value: o, label: o };
        return item.value === value ? { ...item, label: `${label}: ${item.label}` } : item;
      })
    : options;
  return (
    <Select
      aria-label={label}
      className={cn(className, value && "rounded-lg ring-2 ring-brand-600/50")}
      value={value}
      placeholder={`${label}: all`}
      options={shown}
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
      <div className="max-h-80 overflow-y-auto p-1.5" role="group" aria-label={label} onKeyDown={(e) => moveFocusInList(e, e.currentTarget)}>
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

/**
 * The filters applied right now, as chips ("Priority: Hot ×"): each one is removed with its ×, all of them with
 * "Clear all". Changes show at once (the list catches up), with "Updating…" while it loads.
 */
export function AppliedFilters({ search, filters = [], dateRange, className }) {
  const { get, setParams, pending } = useQueryState();
  const labelOf = (f, value) => {
    const o = (f.options ?? []).map((x) => (typeof x === "object" ? x : { value: x, label: x })).find((x) => String(x.value) === value);
    return o?.label ?? value;
  };
  const chips = [];
  const q = get("q");
  if (search && q) chips.push({ key: "q", text: `Search: “${q}”`, remove: () => setParams({ q: "" }) });
  // the date is a filter too: shown as a chip and removed by "Clear all" with the rest
  const [from, to] = [get("from"), get("to")];
  if (dateRange && (from || to)) {
    const label = typeof dateRange === "string" ? dateRange : "Date";
    chips.push({ key: "from", also: ["to", "range"], text: `${label}: ${from && to && from !== to ? `${from} – ${to}` : from || to}`, remove: () => setParams({ range: "", from: "", to: "" }) });
  }
  for (const f of filters) {
    const value = get(f.key);
    if (!value) continue;
    if (f.type === "multi") {
      const values = value.split("|").filter(Boolean);
      for (const v of values) {
        chips.push({ key: `${f.key}:${v}`, text: `${f.label}: ${labelOf(f, v)}`, remove: () => setParams({ [f.key]: values.filter((x) => x !== v).join("|") }) });
      }
    } else {
      chips.push({ key: f.key, text: `${f.label}: ${f.type === "text" ? `“${value}”` : labelOf(f, value)}`, remove: () => setParams({ [f.key]: "" }) });
    }
  }
  if (!chips.length) return null;
  return (
    <div className={cn("flex w-full basis-full flex-wrap items-center gap-1.5", className)} aria-label="Applied filters">
      <span className="text-xs font-medium text-ink-muted">Applied:</span>
      {chips.map((c) => (
        <span key={c.key} className="inline-flex max-w-full items-center gap-1 rounded-full border border-brand-200 bg-brand-50 py-0.5 pr-1 pl-2.5 text-xs font-medium text-brand-800">
          <span className="truncate">{c.text}</span>
          <button type="button" onClick={c.remove} className="flex size-5 shrink-0 items-center justify-center rounded-full text-brand-700 hover:bg-brand-100 hover:text-brand-800" aria-label={`Remove ${c.text}`}>
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}
      {chips.length > 1 && (
        <button type="button" onClick={() => setParams(Object.fromEntries(chips.flatMap((c) => [c.key.split(":")[0], ...(c.also ?? [])]).map((k) => [k, ""])))} className="rounded-full px-2 py-0.5 text-xs font-medium text-ink-muted hover:bg-neutral-bg hover:text-ink">
          Clear all
        </button>
      )}
      {pending && <span className="text-xs text-ink-muted" role="status">Updating…</span>}
    </div>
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
  const panelId = useSafeId();
  return (
    <div className={cn("flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center", className)}>
      {(search || (hasFilters && collapsible)) && (
        <div className="flex min-w-0 gap-2 lg:contents">
          {search && (
            <SearchInput
              placeholder={typeof search === "object" && search ? search.placeholder : search}
              suggest={typeof search === "object" && search ? search.suggest : undefined}
              className="flex-1 lg:w-72 lg:flex-none"
            />
          )}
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
      <AppliedFilters search={search} filters={filters} dateRange={dateRange} />
    </div>
  );
}
