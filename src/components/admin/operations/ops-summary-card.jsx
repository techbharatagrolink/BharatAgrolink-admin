import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICON_TONE = {
  brand: "bg-brand-50 text-brand-700",
  warning: "bg-warning-bg text-warning-ink",
  danger: "bg-danger-bg text-danger-ink",
  info: "bg-info-bg text-info-ink",
  success: "bg-success-bg text-success-ink",
  neutral: "bg-neutral-bg text-neutral-ink",
};

/**
 * One Operations Live Dashboard card. When `href` is set the whole card opens it (the list behind `value`);
 * each `details` row ({ label, value, href, tone: "danger" to flag a non-zero value })
 * can open its own list. `badge`: { label, tone } status pill next to the title. `detailsColumns`: lay the
 * detail rows out in 2 or 3 columns on wide screens (for a card spanning the row).
 */
export function OpsSummaryCard({ title, icon: Icon, tone = "brand", value, caption, href, badge, details = [], detailsColumns = 1, className }) {
  return (
    <div className={cn(className, "group relative flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]", href && "transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-hover)]")}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && (
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", ICON_TONE[tone])}>
              <Icon className="size-4" aria-hidden />
            </span>
          )}
          <h3 className="truncate text-small font-semibold text-ink">
            {/* Stretched link: the whole card is clickable; detail links below sit above it. */}
            {href ? (
              <Link href={href} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
        </div>
        {badge && (
          <Badge tone={badge.tone} dot>
            {badge.label}
          </Badge>
        )}
      </div>

      <p className="mt-3 text-[28px] font-bold leading-none tracking-tight text-ink tabular">{value == null ? "—" : formatNumber(value)}</p>
      {caption && <p className="mt-1.5 text-xs text-ink-muted">{caption}</p>}

      {details.length > 0 && (
        <dl className={cn("mt-3 grid gap-x-8 gap-y-1 border-t border-line pt-2.5 text-small", detailsColumns === 2 && "sm:grid-cols-2", detailsColumns === 3 && "sm:grid-cols-2 lg:grid-cols-3")}>
          {details.map((d) => (
            <div key={d.label} className="flex items-center justify-between gap-2">
              <dt className="truncate text-ink-soft">{d.label}</dt>
              <dd className={cn("tabular font-medium", d.tone === "danger" && d.value > 0 ? "text-danger-ink" : "text-ink")}>
                {d.href ? (
                  <Link href={d.href} className="relative z-10 hover:text-brand-700 hover:underline">
                    {d.value == null ? "—" : formatNumber(d.value)}
                  </Link>
                ) : d.value == null ? (
                  "—"
                ) : (
                  formatNumber(d.value)
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {href && (
        <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-medium text-brand-700 opacity-80 group-hover:opacity-100">
          View records <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      )}
    </div>
  );
}
