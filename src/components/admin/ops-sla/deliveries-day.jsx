import Form from "next/form";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/page";
import { MiniTable } from "@/components/admin/dashboard/range-switch";
import { formatDateTime, formatINR, formatMobile } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * "Deliveries on a day" (API GET /admin/operations/deliveries?day&person): every customer order that went
 * out for delivery that day, or whose courier expected / promised delivery date is that day, with the
 * customer's name and phone so the ops person can call. One row per order (its parcels folded in).
 */

const RESULT = {
  failed: { tone: "danger", label: "Delivery failed" },
  ofd: { tone: "info", label: "Out for delivery" },
  expected: { tone: "warning", label: "Due, not out yet" },
  delivered: { tone: "success", label: "Delivered" },
  returned: { tone: "neutral", label: "Returned (RTO)" },
};
const MODE = { cod: "COD", partial: "Part paid", prepaid: "Prepaid" };
const istDate = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
const dayLabel = (ymd) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));
const shortDay = (ymd) => (ymd ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`)) : null);

/** Today / yesterday / tomorrow as IST dates (outside the component: Date.now is not pure). */
function dayChips() {
  const shift = (n) => istDate(new Date(Date.now() + n * 86400000));
  return [
    { label: "Yesterday", day: shift(-1) },
    { label: "Today", day: shift(0) },
    { label: "Tomorrow", day: shift(1) },
  ];
}

/** basePath: the dashboard; query: its other filters (kept when the day changes). */
export function DeliveriesDay({ data, error, day, basePath, query, person = false, className = "" }) {
  const href = (d) => `${basePath}?${new URLSearchParams({ ...query, day: d })}#deliveries`;
  const chips = dayChips();
  const shown = data?.day ?? day;
  const c = data?.counts ?? {};
  const open = (c.ofd ?? 0) + (c.failed ?? 0) + (c.expected ?? 0);

  return (
    <Card id="deliveries" className={cn("scroll-mt-20", className)}>
      <CardHeader
        title={`Deliveries on ${dayLabel(shown)}`}
        description="Orders out for delivery that day, or due that day by the courier's expected / promised date. Call the customer so they are home and keep the cash ready; failed attempts first."
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((chip) => (
              <Link
                key={chip.label}
                href={href(chip.day)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition",
                  shown === chip.day ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-ink-soft hover:border-line-strong",
                )}
              >
                {chip.label}
              </Link>
            ))}
            <Form action={basePath} className="flex items-center gap-1.5">
              {Object.entries(query).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
              <input type="date" name="day" defaultValue={shown} aria-label="Delivery day" className="h-7 rounded-md border border-line bg-surface px-2 text-xs text-ink" />
              <button type="submit" className="h-7 rounded-md border border-line px-2 text-xs font-medium text-ink-soft hover:border-line-strong">
                Show
              </button>
            </Form>
          </div>
        }
      />
      {!data ? (
        <div className="p-4">
          <Notice tone="warning">The delivery list could not be loaded: {error}</Notice>
        </div>
      ) : (
        <>
          {data.total ? (
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-line px-4 py-2.5 text-small text-ink-soft">
              <span>
                <b className="tabular text-ink">{data.total}</b> orders
              </span>
              {open ? (
                <span>
                  <b className="tabular text-ink">{open}</b> still to deliver
                  {c.failed ? <span className="text-danger-ink"> · {c.failed} failed attempt{c.failed > 1 ? "s" : ""}</span> : null}
                </span>
              ) : null}
              {c.delivered ? (
                <span>
                  <b className="tabular text-ink">{c.delivered}</b> already delivered (not listed)
                </span>
              ) : null}
              {data.cashOrders ? (
                <span>
                  <b className="tabular text-ink">{data.cashOrders}</b> to pay cash on delivery · {formatINR(data.cashValue)} order value
                </span>
              ) : null}
            </div>
          ) : null}
          {!data.datesSaved ? (
            <p className="border-b border-line px-4 py-2 text-xs text-ink-muted">
              Courier expected delivery dates are not saved yet, so only orders already out for delivery are listed. Due dates start showing within a few hours of the update going live.
            </p>
          ) : null}
          <MiniTable
            empty={c.delivered ? `All ${c.delivered} order${c.delivered > 1 ? "s" : ""} for ${dayLabel(shown)} are delivered; nothing left to call.` : `No orders out for delivery or due on ${dayLabel(shown)}.`}
            rows={data.rows}
            columns={[
              {
                key: "result",
                label: "Status",
                render: (r) => (
                  <span className="space-y-0.5">
                    <Badge tone={RESULT[r.result]?.tone ?? "neutral"}>{RESULT[r.result]?.label ?? r.result}</Badge>
                    <span className="block text-[11px] text-ink-muted">{r.why}</span>
                  </span>
                ),
              },
              {
                key: "orderId",
                label: "Order",
                render: (r) => (
                  <span>
                    <Link href={r.href} className="font-mono text-xs text-brand-700 hover:underline">
                      {r.orderId}
                    </Link>
                    {r.parcels > 1 ? <span className="block text-[11px] text-ink-muted">{r.parcels} parcels</span> : null}
                  </span>
                ),
              },
              {
                key: "customer",
                label: "Customer · phone",
                render: (r) => (
                  <span className="block max-w-56">
                    <span className="block truncate text-xs font-medium text-ink">{r.customer || "—"}</span>
                    {r.mobile ? (
                      <a href={`tel:${String(r.mobile).replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                        <PhoneCall className="size-3" aria-hidden /> {formatMobile(r.mobile)}
                      </a>
                    ) : (
                      <span className="text-xs text-ink-muted">No phone</span>
                    )}
                    <span className="block truncate text-[11px] text-ink-muted">{[r.city, r.state, r.pincode].filter(Boolean).join(", ")}</span>
                  </span>
                ),
              },
              {
                key: "product",
                label: "Order",
                render: (r) => (
                  <span className="block max-w-60">
                    <span className="block truncate text-xs text-ink" title={r.product}>{r.product}</span>
                    <span className="block text-xs text-ink-muted">
                      {MODE[r.paymentMode] ?? r.paymentMode} · {formatINR(r.value)}
                    </span>
                  </span>
                ),
              },
              {
                key: "ofd",
                label: "Out for delivery / due",
                render: (r) => (
                  <span className="whitespace-nowrap text-xs">
                    {r.ofd ? <span className="block">Out {formatDateTime(r.ofd)}</span> : null}
                    {r.expected || r.promised ? <span className="block text-ink-muted">Due {shortDay(r.expected ?? r.promised)}</span> : null}
                    {r.delivered && r.result === "delivered" ? <span className="block text-success-ink">Delivered {formatDateTime(r.delivered)}</span> : null}
                    {!r.ofd && !r.expected && !r.promised ? "—" : null}
                  </span>
                ),
              },
              {
                key: "awb",
                label: "Courier",
                render: (r) => (
                  <span className="text-xs">
                    {r.courier ?? "—"}
                    {r.awb ? <span className="block max-w-40 truncate font-mono text-[11px] text-ink-muted" title={r.awb}>{r.awb}</span> : null}
                  </span>
                ),
              },
              {
                key: "called",
                label: "Called / remark",
                render: (r) => (r.called ? <span className="text-xs text-success-ink">{formatDateTime(r.called)}</span> : <span className="text-xs text-ink-muted">Not yet</span>),
              },
              ...(person ? [] : [{ key: "owner", label: "Ops owner", render: (r) => <span className={cn("text-xs", r.owner === "Unassigned" && "text-ink-muted")}>{r.owner}</span> }]),
            ]}
          />
        </>
      )}
    </Card>
  );
}
