import Link from "next/link";
import { CheckCircle2, ClipboardList, Target } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * The two "what do I do now" panels of the Operations SLA board:
 *   ProcessQueue  paid sub-orders not booked with a courier yet (oldest deadline first) + payments taken
 *                 on a manual order whose order was never created
 *   GreenPlan     per KPI below target: how far from green, and the open work that moves it
 */

/** Plain-language duration: "45 min", "6 h", "3 days 19 h". */
export const duration = (h) => {
  if (h == null) return "—";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `${Math.round(h)} h`;
  const d = Math.floor(h / 24);
  const r = Math.round(h % 24);
  return `${d} day${d === 1 ? "" : "s"}${r && d < 7 ? ` ${r} h` : ""}`;
};

const alertLink = (basePath, query, type) => `${basePath}?${new URLSearchParams({ ...query, ...(type ? { alert: type } : {}) })}${type ? "#alerts" : ""}`;
/** The records page behind a card: every order waiting in a stage, or every order counted in a KPI. */
export const recordsLink = (basePath, query, kind, id) => `${basePath}/records?${new URLSearchParams({ ...query, kind, id })}`;
const MODE = { cod: "COD", partial: "Partial", prepaid: "Prepaid" };

export function ProcessQueue({ q, person, owner = "", basePath, query }) {
  if (!q) return null;
  const late = q.paidNoOrder?.length ?? 0;
  return (
    <Card id="process" className="scroll-mt-20">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <ClipboardList className="size-4 text-brand-700" aria-hidden />
            {person ? `${owner ? `${owner}: o` : "My o"}rders to process` : "Orders to process"}
          </span>
        }
        description="Money received (online payment, or the advance the sales person collected), courier not booked yet. Book the oldest first."
        actions={
          <span className="flex flex-wrap gap-1">
            <Badge tone={q.waiting ? "info" : "success"}>{q.waiting} to book</Badge>
            {q.overdue ? <Badge tone="danger">{q.overdue} past limit</Badge> : null}
            <Badge tone="neutral">{q.bookedToday} booked today</Badge>
          </span>
        }
      />
      {late ? (
        <div className="border-b border-line bg-warning-bg/50 px-4 py-2.5 text-small text-ink">
          <span className="font-semibold">{late} payment{late === 1 ? "" : "s"} taken but no order created</span>:{" "}
          {q.paidNoOrder.slice(0, 4).map((p, i) => (
            <span key={p.id}>
              {i ? ", " : ""}
              {p.salesPerson ?? "sales"} {formatINR(p.amount)} ({duration(p.waitedHours)} ago)
            </span>
          ))}
          {late > 4 ? ` and ${late - 4} more` : ""}.{" "}
          <Link href={q.paidNoOrder[0].href} className="font-medium text-brand-700 hover:underline">
            Create the orders
          </Link>
        </div>
      ) : null}
      {q.rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-micro uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2 font-semibold">Order</th>
                <th className="px-3 py-2 font-semibold">Customer · product</th>
                <th className="px-3 py-2 font-semibold">Payment</th>
                <th className="px-3 py-2 font-semibold">Money taken by</th>
                {person ? null : <th className="px-3 py-2 font-semibold">Ops owner</th>}
                <th className="px-4 py-2 text-right font-semibold">Book by</th>
              </tr>
            </thead>
            <tbody>
              {q.rows.slice(0, 25).map((r) => (
                <tr key={r.id} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-2">
                    <Link href={r.href} className="font-mono text-xs text-brand-700 hover:underline">
                      {r.orderId}
                    </Link>
                    <span className="block max-w-44 truncate text-xs text-ink-muted" title={r.seller}>{r.seller}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="block max-w-56 truncate text-xs text-ink">{r.customer || "—"}</span>
                    <span className="block max-w-56 truncate text-xs text-ink-muted" title={r.product}>{r.product}</span>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <span className="font-medium">{MODE[r.paymentMode] ?? r.paymentMode}</span>
                    <span className="block text-ink-muted">{r.advance != null && r.paymentMode === "partial" ? `${formatINR(r.advance)} advance of ${formatINR(r.value)}` : formatINR(r.value)}</span>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {r.salesPerson ?? <span className="text-ink-muted">Website</span>}
                    <span className="block text-ink-muted">{formatDateTime(r.paidAt)}</span>
                  </td>
                  {person ? null : <td className="px-3 py-2 text-xs">{r.owner === "Unassigned" ? <span className="text-ink-muted">Unassigned</span> : r.owner}</td>}
                  <td className="px-4 py-2 text-right text-xs tabular">
                    {r.overdueHours ? (
                      <span className="font-semibold text-danger-ink">late by {duration(r.overdueHours)}</span>
                    ) : (
                      <span className={r.dueInHours <= 1 ? "font-semibold text-warning-ink" : "text-ink-soft"}>in {duration(r.dueInHours)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {q.rows.length > 25 ? (
            <p className="border-t border-line px-4 py-2 text-center text-small">
              <Link href={recordsLink(basePath, query, "stage", "booking")} className="font-medium text-brand-700 hover:underline">
                All {q.waiting} not booked
              </Link>
            </p>
          ) : null}
        </div>
      ) : (
        <p className="flex items-center justify-center gap-2 px-4 py-5 text-sm text-ink-soft">
          <CheckCircle2 className="size-4 text-success-ink" aria-hidden />
          Every paid order is booked with a courier.
        </p>
      )}
    </Card>
  );
}

/** KPI -> what to do now, with the open count that action clears. */
function actionFor(k, ctx) {
  const stage = (id) => ctx.journey.find((s) => s.id === id)?.waiting ?? 0;
  const alerts = (type) => ctx.alertCounts.find((c) => c.type === type)?.total ?? 0;
  const left = Math.max(0, k.total - k.hit);
  switch (k.code) {
    case "booked_4h_pct":
    case "same_day_process_pct":
      return { text: "Book paid orders within 4 working hours, the same day", n: ctx.toBook, href: "#process", verb: "to book now" };
    case "delivery_call_24h_pct":
      return { text: "Call every customer within 24 h of delivery and add a remark on the order", n: stage("call"), href: recordsLink(ctx.basePath, ctx.query, "stage", "call"), verb: "to call now" };
    case "ndr_resolution_pct":
      return { text: "Re-attempt or confirm the address on each failed delivery", n: stage("ndr"), href: recordsLink(ctx.basePath, ctx.query, "stage", "ndr"), verb: "failed deliveries open" };
    case "dispatch_24h_pct":
    case "dispatch_48h_pct":
      return { text: "Call the seller the day of booking so the parcel is ready for pickup", n: stage("pickup"), href: recordsLink(ctx.basePath, ctx.query, "stage", "pickup"), verb: "waiting for pickup" };
    case "ofd_success_pct":
      return { text: "Call the customer before the courier goes out; share the AWB and delivery day", n: stage("delivery"), href: recordsLink(ctx.basePath, ctx.query, "stage", "delivery"), verb: "out for delivery now" };
    case "edd_accuracy_pct":
      return { text: "Escalate shipments with no courier movement to the courier", n: stage("transit"), href: recordsLink(ctx.basePath, ctx.query, "stage", "transit"), verb: "in transit now" };
    case "rto_pct":
      return { text: "Confirm COD and first-time orders by phone before booking", n: ctx.risky, href: "#rto", verb: "risky orders open" };
    case "confirmation_pct":
      return { text: "Call before cancelling: offer a new date or product", n: left, href: "/admin/orders?status=Cancelled", verb: "cancelled" };
    case "kyc_approval_24h_pct":
      return { text: "Review new seller KYC documents the same day", n: alerts("kyc"), href: alertLink(ctx.basePath, ctx.query, "kyc"), verb: "KYC waiting" };
    case "agreement_signed_pct":
      return { text: "Send the current agreement to sellers who have not signed", n: left, href: "/admin/vendors/agreements?status=pending", verb: "not signed" };
    case "stock_in_stock_pct":
      return { text: "Ask sellers to restock or hide out-of-stock items", n: left, href: "/admin/inventory/stock?status=OUT_OF_STOCK", verb: "out of stock" };
    case "ticket_resolution_pct":
      return { text: "Close open support tickets", n: left, href: "/admin/support", verb: "open" };
    default:
      return null;
  }
}

/** How far from green: "8 more of 15 on time" or "18 too many returns". */
function gap(k) {
  if (k.lowerIsBetter) {
    const allowed = Math.floor((k.target * k.total) / 100);
    return `${formatNumber(k.hit)} of ${formatNumber(k.total)} came back; green allows ${allowed}`;
  }
  const need = Math.max(0, Math.ceil((k.target * k.total) / 100 - k.hit));
  return `${formatNumber(k.hit)} of ${formatNumber(k.total)}; green needs ${need} more`;
}

export function GreenPlan({ data, basePath, query }) {
  const ctx = {
    basePath,
    query,
    journey: data.journey,
    alertCounts: data.alertCounts,
    toBook: data.toProcess?.waiting ?? 0,
    risky: data.rto.risky.filter((r) => r.level === "High").length,
  };
  const rows = data.kpis
    .filter((k) => k.actual != null && k.total > 0 && k.status !== "Good")
    .map((k) => ({ k, a: actionFor(k, ctx), score: k.lowerIsBetter ? k.target / Math.max(k.actual, 0.1) : k.actual / k.target }))
    .filter((r) => r.a)
    .sort((x, y) => x.score - y.score);
  // Nothing measured at all: say nothing (the score card already says so), never "all green".
  if (!data.kpis.some((k) => k.actual != null && k.total > 0)) return null;
  if (!rows.length) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-soft">
        <CheckCircle2 className="size-4 text-success-ink" aria-hidden />
        Every KPI with data is green in this period.
      </p>
    );
  }
  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Target className="size-4 text-brand-700" aria-hidden />
            Tasks to turn green
          </span>
        }
        description="Each KPI below target, how far it is from green, and the open work that fixes it. Worst first."
      />
      <ul className="divide-y divide-line">
        {rows.map(({ k, a }) => (
          <li key={k.code} className="grid gap-2 px-4 py-2.5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <p className="truncate text-small font-medium text-ink" title={k.explain}>{k.name.replace(/ %$/, "").replace(/ \(Max cap\)/, "")}</p>
              <p className="text-xs text-ink-muted">
                <span className="font-semibold tabular text-ink-soft">{k.actual}%</span> now · target {k.lowerIsBetter ? "≤ " : ""}
                {k.target}% · safe limit {k.lowerIsBetter ? "≤ " : "≥ "}
                {k.kri}%
              </p>
            </div>
            <div className="min-w-0 text-xs">
              <p className="text-ink">{a.text}</p>
              <p className="text-ink-muted">{gap(k)}{k.lowSample ? " · small sample" : ""}</p>
            </div>
            <Link
              href={a.href}
              className={cn(
                "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                a.n ? "border-brand-600 bg-brand-50 text-brand-700 hover:border-brand-700" : "border-line text-ink-muted hover:border-line-strong",
              )}
            >
              <span className="font-bold tabular">{formatNumber(a.n)}</span> {a.verb}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
