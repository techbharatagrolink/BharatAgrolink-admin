import Link from "next/link";
import { CalendarCheck2, CalendarRange } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * Rate basis filter for the Main Dashboard's Orders overview. No cards of its own: it only decides
 * how the existing Delivered, RTO orders and RTO rate cards are counted.
 *
 *   Activity date (default, unchanged): each delivery / RTO on its own date, so an October order
 *     delivered or returned in November counts in November.
 *   Order cohort: outcome of the B2C orders CREATED in the selected dates, whenever it happened.
 *     Eligible = sub-orders − cancelled − rejected; delivery rate = Delivered / Eligible;
 *     RTO rate = RTO / Eligible (orders.cohortRates from the API).
 *
 * The filter is the `basis` URL parameter (activity | cohort); it is not sent to the API.
 */

export const rateBasisOf = (params) => (params?.basis === "cohort" ? "cohort" : "activity");

function hrefWith(params, basis) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (k === "basis" || v == null || v === "") continue;
    q.set(k, Array.isArray(v) ? v[0] : v);
  }
  if (basis === "cohort") q.set("basis", "cohort");
  const s = q.toString();
  return `/admin/dashboard${s ? `?${s}` : ""}#dash-section-orders`;
}

/** The two-way switch plus one line saying what the cards mean now (and whether the cohort is settled). */
export function RateBasisFilter({ basis, params, cohort }) {
  const options = [
    { key: "activity", label: "Activity date", icon: CalendarRange, title: "Each delivery / RTO counted on the date it happened (current method)" },
    { key: "cohort", label: "Order cohort", icon: CalendarCheck2, title: "Outcome of the orders created in the selected dates, whenever it happened" },
  ];
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className={cn("min-w-0 text-xs", basis === "cohort" && cohort && !cohort.settled ? "text-warning-ink" : "text-[var(--z-muted)]")}>
        {basis === "cohort"
          ? cohort
            ? `Order cohort: Delivered, RTO orders and RTO rate are for B2C orders created in these dates, whatever date they were delivered or returned. Rates are of ${formatNumber(cohort.eligible)} eligible sub-orders (cancelled/rejected left out).${cohort.settled ? "" : ` Not settled yet: orders from the last ${cohort.settleDays} days are still moving.`}`
            : "Order cohort covers B2C orders only; not available for the B2B-only view."
          : "Activity date: deliveries and RTOs are counted on the date they happened."}
      </p>
      <div role="radiogroup" aria-label="Rate basis" className="inline-flex shrink-0 rounded-lg bg-[var(--z-canvas)] p-0.5 ring-1 ring-[var(--z-line)]">
        {options.map((o) => {
          const active = basis === o.key;
          const Icon = o.icon;
          return (
            <Link
              key={o.key}
              href={hrefWith(params, o.key)}
              scroll={false}
              role="radio"
              aria-checked={active}
              title={o.title}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                active ? "bg-[var(--z-card)] text-[var(--z-ink)] shadow-sm ring-1 ring-[var(--z-line)]" : "text-[var(--z-muted)] hover:text-[var(--z-ink)]"
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {o.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
