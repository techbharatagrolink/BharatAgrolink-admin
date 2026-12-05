import { cn } from "@/lib/utils";

export function Card({ className, as: Tag = "section", ...props }) {
  return <Tag className={cn("min-w-0 rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]", className)} {...props} />;
}

export function CardHeader({ title, description, actions, className, children }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3", className)}>
      <div className="min-w-0">
        {title && <h2 className="text-section font-semibold text-ink" title={typeof description === "string" ? description : undefined}>{title}</h2>}
        {description && <p data-card-desc className="mt-0.5 text-xs text-ink-muted">{description}</p>}
        {children}
      </div>
      {actions && <div className="ba-phone-actions flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }) {
  return <div className={cn("p-4", className)} {...props} />;
}

export function CardTitle({ className, children }) {
  return <h2 className={cn("text-section font-semibold text-ink", className)}>{children}</h2>;
}

export function CardContent({ className, ...props }) {
  return <div className={cn("p-4", className)} {...props} />;
}
