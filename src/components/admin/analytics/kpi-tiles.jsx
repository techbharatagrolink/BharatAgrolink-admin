import Link from "next/link";
import { cn } from "@/lib/utils";

const TONE_ICON = {
  brand: "bg-brand-50 text-brand-700",
  info: "bg-info-bg text-info-ink",
  warning: "bg-warning-bg text-warning-ink",
  danger: "bg-danger-bg text-danger-ink",
  success: "bg-success-bg text-success-ink",
  neutral: "bg-neutral-bg text-neutral-ink",
};

/**
 * A compact row of key numbers for a Behaviour Analytics screen: 2 per row on phones, up to `cols` on wide screens.
 * `items` = [{ label, value, hint?, icon?, tone?, href? }] (falsy items are skipped).
 */
export function KpiTiles({ items, cols = 4, className }) {
  const list = items.filter(Boolean);
  const wide = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" }[cols] ?? "lg:grid-cols-4";
  return (
    <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3", wide, className)}>
      {list.map((t) => {
        const Icon = t.icon;
        const body = (
          <>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-xs font-medium text-ink-muted">{t.label}</p>
              {Icon && (
                <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", TONE_ICON[t.tone ?? "brand"])}>
                  <Icon className="size-4" aria-hidden />
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xl font-bold tracking-tight text-ink tabular sm:text-2xl">{t.value}</p>
            {t.hint && <p className="mt-0.5 truncate text-[11px] text-ink-muted" title={typeof t.hint === "string" ? t.hint : undefined}>{t.hint}</p>}
          </>
        );
        const cls = "block min-w-0 rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-card)] transition-all";
        return t.href ? (
          <Link key={t.label} href={t.href} className={cn(cls, "hover:-translate-y-0.5 hover:border-line-strong")}>
            {body}
          </Link>
        ) : (
          <div key={t.label} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** A highlighted one-line finding ("Biggest drop-off: …") with an icon. */
export function Insight({ icon: Icon, tone = "info", title, children }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border p-3", { info: "border-info-ink/20 bg-info-bg", warning: "border-warning-ink/20 bg-warning-bg", danger: "border-danger-ink/20 bg-danger-bg", success: "border-success-ink/20 bg-success-bg" }[tone])}>
      {Icon && <Icon className={cn("mt-0.5 size-5 shrink-0", { info: "text-info-ink", warning: "text-warning-ink", danger: "text-danger-ink", success: "text-success-ink" }[tone])} aria-hidden />}
      <div className="min-w-0 text-sm">
        {title && <p className="font-semibold text-ink">{title}</p>}
        <div className="text-ink-soft">{children}</div>
      </div>
    </div>
  );
}
