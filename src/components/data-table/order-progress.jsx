import { cn } from "@/lib/utils";

/*
 * Order journey progress bar (Manage Orders / My Orders list and the order pop-up): five steps
 * Placed → Confirmed → Packed → Shipped → Delivered, filled up to the order's status. Cancelled / rejected / RTO /
 * undelivered show in red at the step they stopped; returns show in amber after Delivered.
 */
export const ORDER_STEPS = ["Placed", "Confirmed", "Packed", "Shipped", "Delivered"];

const STEP_OF = {
  placed: 0,
  pending: 0,
  accepted: 1,
  confirmed: 1,
  packed: 2,
  "pending pickup": 2,
  "ready to ship": 2,
  shipped: 3,
  "in transit": 3,
  "out for delivery": 3,
  undelivered: 3,
  rto: 3,
  "rto delivered": 3,
  delivered: 4,
  "return requested": 4,
  "return completed": 4,
  cancelled: 0,
  rejected: 0,
};
const STOPPED = new Set(["cancelled", "rejected", "rto", "rto delivered", "undelivered"]);
const RETURNED = new Set(["return requested", "return completed"]);

/**
 * { step (0-4), label, tone: "ok" | "danger" | "warning", done } for an order; null when there is none.
 * lines (optional, the order's products): a split order follows its least advanced product still on its way
 * (cancelled / rejected products left out) and says how many are delivered.
 */
export function orderStage(status, lines) {
  const list = Array.isArray(lines) ? lines.map((l) => String(l?.status || "Placed")) : [];
  const active = list.filter((s) => !["cancelled", "rejected"].includes(s.toLowerCase()));
  if (list.length > 1 && active.length && new Set(active.map((s) => s.toLowerCase())).size > 1) {
    const slowest = active.reduce((a, b) => ((STEP_OF[b.toLowerCase()] ?? 0) < (STEP_OF[a.toLowerCase()] ?? 0) ? b : a));
    const base = orderStage(slowest);
    const delivered = active.filter((s) => s.toLowerCase() === "delivered").length;
    return { ...base, done: false, label: `${base.label} · ${delivered ? `${delivered} of ${active.length} delivered` : `${active.length} items`}` };
  }
  return orderStageOf(status);
}

function orderStageOf(status) {
  const s = String(status ?? "").trim().toLowerCase();
  if (!s) return null;
  const step = STEP_OF[s] ?? 0;
  const tone = STOPPED.has(s) ? "danger" : RETURNED.has(s) ? "warning" : "ok";
  const label = tone === "ok" ? (s === "delivered" ? "Delivered" : `${ORDER_STEPS[step]}${String(status) !== ORDER_STEPS[step] ? ` · ${status}` : ""}`) : String(status);
  return { step, label, tone, done: s === "delivered" };
}

/** compact: the list cell (bar + short label); otherwise the pop-up version with every step named. */
export function OrderProgress({ status, lines, compact = false }) {
  const stage = orderStage(status, lines);
  if (!stage) return <span className="text-ink-muted">—</span>;
  const fill = stage.tone === "danger" ? "bg-danger" : stage.tone === "warning" ? "bg-warning-ink" : stage.done ? "bg-success-ink" : "bg-brand-600";
  const text = stage.tone === "danger" ? "text-danger-ink" : stage.tone === "warning" ? "text-warning-ink" : stage.done ? "text-success-ink" : "text-ink-soft";
  const title = `${stage.label} — step ${stage.step + 1} of ${ORDER_STEPS.length}`;

  if (compact)
    return (
      <span className="block w-full min-w-[120px]" title={title} aria-label={`Order journey: ${title}`}>
        <span className="flex gap-0.5" aria-hidden>
          {ORDER_STEPS.map((name, i) => (
            <span key={name} className={cn("h-1.5 flex-1 rounded-full", i <= stage.step ? fill : "bg-line")} />
          ))}
        </span>
        <span className={cn("mt-1 block truncate text-micro font-medium", text)}>{stage.label}</span>
      </span>
    );

  return (
    <div className="w-full" aria-label={`Order journey: ${title}`}>
      <ol className="flex items-start">
        {ORDER_STEPS.map((name, i) => {
          const reached = i <= stage.step;
          const current = i === stage.step;
          return (
            <li key={name} className="relative flex flex-1 flex-col items-center text-center">
              {i > 0 ? <span className={cn("absolute top-[9px] right-1/2 left-[-50%] h-0.5", reached ? fill : "bg-line")} aria-hidden /> : null}
              <span
                className={cn(
                  "relative z-[1] flex size-5 items-center justify-center rounded-full border-2 text-[10px] font-bold",
                  reached ? cn(fill, "border-transparent text-white") : "border-line bg-surface text-ink-muted",
                  current && "ring-4 ring-brand-600/15",
                )}
                aria-hidden
              >
                {i + 1}
              </span>
              <span className={cn("mt-1 text-[11px] leading-tight font-medium", reached ? "text-ink" : "text-ink-muted")}>{name}</span>
            </li>
          );
        })}
      </ol>
      <p className={cn("mt-2 text-center text-xs font-semibold", text)}>{stage.label}</p>
    </div>
  );
}
