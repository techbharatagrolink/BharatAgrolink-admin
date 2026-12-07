"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Filter, RotateCcw, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { startRouteProgress } from "@/components/admin/shell/route-progress";

const query = (values) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) if (v && !(k === "type" && v === "all")) params.set(k, v);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

// variant="zoho" restyles the bar for the main dashboard; the default look is kept for the card pages.
export function DashboardFilters({ values, options, label, variant }) {
  const z = variant === "zoho";
  const router = useRouter();
  const pathname = usePathname();
  const [draft, setDraft] = useState(values);
  const [lastValues, setLastValues] = useState(values);
  const [expanded, setExpanded] = useState(false);
  if (lastValues !== values) {
    setLastValues(values);
    setDraft(values);
  }

  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const sticky = { vendor: values.vendor, type: values.type, season: values.season, cycle: values.cycle };
  const dateError = draft.from && draft.to && draft.to < draft.from ? "End date is before start date." : (draft.from && !draft.to) || (!draft.from && draft.to) ? "Choose both dates." : null;
  const extraCount = ["fy", "season", "cycle", "type"].filter((k) => draft[k] && !(k === "type" && draft[k] === "all")).length;

  const apply = (event) => {
    event.preventDefault();
    if (dateError) return;
    const custom = draft.from && draft.to;
    const next = { ...draft, preset: custom || draft.fy ? "" : draft.preset, fy: custom ? "" : draft.fy };
    startRouteProgress();
    router.push(`${pathname}${query(next)}`, { scroll: false });
  };

  const reset = () => {
    startRouteProgress();
    router.push(pathname, { scroll: false });
  };

  return (
    <form
      onSubmit={apply}
      className={cn(
        "mb-4 p-3 sm:p-4",
        z ? "rounded-xl bg-[var(--z-card)] shadow-[var(--z-shadow)] ring-1 ring-[var(--z-line)] sm:px-5 [&_input]:focus:border-[var(--z-accent)] [&_input]:focus:ring-[var(--z-accent)]/20 [&_label]:text-[var(--z-soft)] [&_select]:focus:border-[var(--z-accent)] [&_select]:focus:ring-[var(--z-accent)]/20" : "rounded-xl border border-line bg-surface",
      )}
      aria-label="Dashboard filters"
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.7fr)_repeat(4,minmax(0,1fr))]">
        <Field htmlFor="dash-filter-seller" label="Seller" className="col-span-2 md:col-span-1">
          {({ id }) => <Select id={id} value={draft.vendor} onChange={(e) => set("vendor", e.target.value)} options={options.vendors} placeholder="All sellers" />}
        </Field>
        <fieldset className="col-span-2 min-w-0 md:col-span-2 xl:col-span-1">
          <legend className="mb-1.5 text-small font-medium text-ink-soft">Date range</legend>
          {/* One box: a day range, a month (or span of months), a year (or span) or a quick pick. */}
          <DateRangePicker from={draft.from} to={draft.to} onChange={({ from, to }) => setDraft((d) => ({ ...d, from, to }))} placeholder="Any date" />
          {dateError && <p className="mt-1 text-xs text-danger-ink" role="alert">{dateError}</p>}
        </fieldset>
        <div className={cn("col-span-2 grid grid-cols-2 gap-3 md:col-span-3 md:grid-cols-4 xl:col-span-4", !expanded && "hidden md:grid")}>
          <Field htmlFor="dash-filter-fy" label="Financial year">
            {({ id }) => <Select id={id} value={draft.fy} onChange={(e) => set("fy", e.target.value)} options={options.financialYears} placeholder="Any year" />}
          </Field>
          <Field htmlFor="dash-filter-season" label="Season">
            {({ id }) => <Select id={id} value={draft.season} onChange={(e) => set("season", e.target.value)} options={options.seasons} placeholder="All seasons" />}
          </Field>
          <Field htmlFor="dash-filter-cycle" label="Payout cycle">
            {({ id }) => <Select id={id} value={draft.cycle} onChange={(e) => set("cycle", e.target.value)} options={options.cycles} placeholder="Any cycle" />}
          </Field>
          <Field htmlFor="dash-filter-type" label="Order type">
            {({ id }) => <Select id={id} value={draft.type} onChange={(e) => set("type", e.target.value)} options={options.orderTypes} />}
          </Field>
        </div>
      </div>

      <div className={cn("mt-3 flex flex-col gap-3 border-t pt-3 lg:flex-row lg:items-center lg:justify-between", z ? "border-[var(--z-line)]" : "border-line")}>
        <div className="-mx-1 overflow-x-auto px-1 scrollbar-thin max-sm:overflow-visible">
          <nav aria-label="Date presets" className="flex min-w-max items-center gap-1.5 max-sm:min-w-0 max-sm:flex-wrap">
            <span className="mr-1 text-micro font-semibold tracking-wide text-ink-muted uppercase max-sm:w-full">Presets</span>
            {options.presets.map((p) => (
              <Link
                key={p.value}
                href={`${pathname}${query({ ...sticky, preset: p.value })}`}
                scroll={false}
                aria-current={values.preset === p.value ? "true" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                  z
                    ? values.preset === p.value
                      ? "border-[var(--z-accent)] bg-[var(--z-accent-soft)] text-[var(--z-accent)]"
                      : "border-[var(--z-line-strong)] text-[var(--z-soft)] hover:border-[var(--z-accent)] hover:text-[var(--z-accent)]"
                    : values.preset === p.value
                      ? "border-brand-600 bg-brand-600 text-brand-fg"
                      : "border-line text-ink-soft hover:border-brand-200 hover:bg-brand-50",
                )}
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2">
          <Button type="button" size="sm" variant="ghost" className="md:hidden max-sm:border max-sm:border-line-strong" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            <SlidersHorizontal className="size-4" aria-hidden /> {expanded ? "Fewer filters" : `More filters${extraCount ? ` (${extraCount})` : ""}`}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={reset} className="max-sm:border max-sm:border-line-strong">
            <RotateCcw className="size-4" aria-hidden /> Reset
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={Boolean(dateError)}
            className={cn("max-sm:col-span-2 max-sm:h-10", z && "bg-[var(--z-accent)] text-white hover:bg-[var(--z-accent-hover)] active:bg-[var(--z-accent-hover)] dark:text-[#0e131c]")}
          >
            <Filter className="size-4" aria-hidden /> Apply filter
          </Button>
        </div>
      </div>
      <p className={cn("mt-2 text-xs", z ? "text-[var(--z-muted)]" : "text-ink-muted")} aria-live="polite">
        Showing: <span className={cn("font-medium", z ? "text-[var(--z-ink)]" : "text-ink-soft")}>{label}</span>
      </p>
    </form>
  );
}
