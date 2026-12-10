import Link from "next/link";
import { CalendarCheck2, CalendarRange, Clock, PackageCheck, PackageX, RotateCcw, TrendingDown } from "lucide-react";
import { KpiCard as StatCard } from "@/components/admin/dashboard/zoho";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * Delivery rate & RTO rate with a basis switch (Main Dashboard → Orders overview).
 *
 *   Activity date (default, as before): each delivery / RTO counted on its own date, so an October
 *     order delivered or returned in November counts in November.
 *     Base = TM + TNP + TP + TIN + TOFD + TD + TRTO (the existing RTO rate's base).
 *   Order cohort: outcome of the B2C orders CREATED in the selected dates, whenever it happened.
 *     Eligible = sub-orders − cancelled − rejected; Delivery = Delivered / Eligible; RTO = RTO / Eligible.
 *     For Business Performance and the investor pitch (use settled months).
 *
 * The switch is the `basis` URL parameter (activity | cohort); the API is not sent it.
 */

export const rateBasisOf = (params) => (params?.basis === "cohort" ? "cohort" : "activity");

const pct = (v) => (v == null || Number.isNaN(Number(v)) ? "N/A" : `${v}%`);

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

function BasisSwitch({ basis, params }) {
  const options = [
    { key: "activity", label: "Activity date", icon: CalendarRange, title: "Each delivery / RTO counted on the date it happened (current method)" },
    { key: "cohort", label: "Order cohort", icon: CalendarCheck2, title: "Outcome of the orders created in the selected dates, whenever it happened" },
  ];
  return (
    <div role="radiogroup" aria-label="Rate basis" className="inline-flex rounded-lg bg-[var(--z-canvas)] p-0.5 ring-1 ring-[var(--z-line)]">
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
  );
}

/**
 * basis: "activity" | "cohort"; activity: orders.rtoRateBreakdown (+ rtoRate); cohort: orders.cohortRates;
 * win: { from, to, label } of the dashboard filter; rtoRateHref: the RTO rate card page (or undefined).
 */
export function RateBasisPanel({ basis, params, activity, cohort, win, rtoRateHref }) {
  const range = win?.from && win?.to ? `${formatDate(win.from)} – ${formatDate(win.to)}` : (win?.label ?? "the selected dates");
  return (
    <div className="mb-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold tracking-wide text-[var(--z-soft)] uppercase">
          Delivery &amp; RTO rate
          <span className="font-normal tracking-normal text-[var(--z-muted)] normal-case">
            {basis === "cohort" ? `B2C orders created ${range}` : `deliveries / RTOs dated ${range}`}
          </span>
        </h3>
        <BasisSwitch basis={basis} params={params} />
      </div>

      {basis === "cohort" ? (
        cohort ? (
          <>
            <div className="z-stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
              <StatCard label="Delivery rate (cohort)" value={pct(cohort.deliveryRate)} hint={`Delivered ÷ eligible · ${formatNumber(cohort.delivered)} / ${formatNumber(cohort.eligible)}`} icon={PackageCheck} tone="brand" />
              <StatCard label="RTO rate (cohort)" value={pct(cohort.rtoRate)} hint={`RTO ÷ eligible · ${formatNumber(cohort.rto)} / ${formatNumber(cohort.eligible)}`} icon={RotateCcw} tone="danger" />
              <StatCard label="Not final yet" value={formatNumber(cohort.notFinal)} hint="Not dispatched yet or still with the courier" icon={Clock} tone="warning" />
              <StatCard
                label="Cancelled before dispatch"
                value={formatNumber(cohort.excluded)}
                hint={`${formatNumber(cohort.cancelled)} cancelled + ${formatNumber(cohort.rejected)} rejected · left out of the rates`}
                icon={PackageX}
                tone="neutral"
              />
            </div>
            <p className={cn("mt-2 text-xs", cohort.settled ? "text-[var(--z-muted)]" : "text-warning-ink")}>
              {cohort.settled
                ? `Settled cohort: ${formatNumber(cohort.daysSinceEnd)} days since its last order date. `
                : `Not settled: orders from the last ${cohort.settleDays} days are still moving, so these rates will change. For the investor pitch use a month that ended ${cohort.settleDays}+ days ago. `}
              Eligible = {formatNumber(cohort.subOrders)} sub-orders − {formatNumber(cohort.excluded)} cancelled/rejected. Delivery + RTO + not final = 100% of eligible. Pick a month in the date filter for a monthly cohort.
            </p>
          </>
        ) : (
          <p className="text-xs text-[var(--z-muted)]">The cohort rates cover B2C orders; they are not available for the B2B-only view.</p>
        )
      ) : (
        <>
          <div className="z-stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
            <StatCard
              label="Delivery rate (activity date)"
              value={pct(activity?.deliveryRate)}
              hint={`TD ÷ base · ${formatNumber(activity?.delivered ?? 0)} / ${formatNumber(activity?.base ?? 0)}, each by its own date`}
              icon={PackageCheck}
              tone="brand"
              href={rtoRateHref}
            />
            <StatCard
              label="RTO rate (activity date)"
              value={pct(activity?.rtoRate)}
              hint={`TRTO ÷ base · ${formatNumber(activity?.rto ?? 0)} / ${formatNumber(activity?.base ?? 0)}, each by its own date`}
              icon={TrendingDown}
              tone={activity?.rtoRate > 10 ? "danger" : "warning"}
              href={rtoRateHref}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--z-muted)]">
            Base = manifested + not picked + pending + in transit + out for delivery + delivered + RTO, each on its own date. An October order delivered or returned in November counts in
            November. Switch to Order cohort for the final outcome of the orders created in these dates.
          </p>
        </>
      )}
    </div>
  );
}
