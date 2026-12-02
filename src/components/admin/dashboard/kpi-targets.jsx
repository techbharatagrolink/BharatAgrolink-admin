import Link from "next/link";
import { ProgressBar } from "@/components/ui/page";
import { kpiHref } from "@/lib/content/admin/kpi-links";
import { cn } from "@/lib/utils";

/** KPI progress list. `actual` null = nothing to measure in the range ("—"). Each KPI with a known page links to it. */
export function KpiTargets({ rows }) {
  return (
    <ul className="space-y-3">
      {rows.map((k) => {
        const hasValue = k.actual != null;
        const actual = Number(k.actual) || 0;
        const lowerIsBetter = k.kri > k.target;
        const breached = hasValue && (lowerIsBetter ? actual > k.kri : actual < k.kri);
        const met = hasValue && (lowerIsBetter ? actual <= k.target : actual >= k.target);
        const tone = breached ? "danger" : met ? "brand" : "warning";
        const href = kpiHref(k);
        const shown = hasValue ? `${actual.toFixed(1)}%` : "—";
        return (
          <li key={k.id}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              {href ? (
                <Link href={href} className="truncate text-ink-soft hover:text-brand-700 hover:underline">
                  {k.name}
                </Link>
              ) : (
                <span className="truncate text-ink-soft">{k.name}</span>
              )}
              <span className={cn("shrink-0 tabular", breached ? "font-medium text-danger-ink" : "text-ink")}>
                {shown} <span className="text-xs text-ink-muted">/ {k.target}%</span>
              </span>
            </div>
            <ProgressBar value={hasValue ? (lowerIsBetter ? Math.max(0, 100 - actual) : actual) : 0} max={100} tone={tone} label={`${k.name}: ${shown}`} />
          </li>
        );
      })}
    </ul>
  );
}
